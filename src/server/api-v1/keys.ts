import "server-only";
import { createHash, randomBytes } from "node:crypto";
import type { ApiKeyAccess } from "@prisma/client";
import { prisma } from "../db";
import { audit } from "../audit";
import { badRequest, notFound } from "../errors";
import { assertStaffActor } from "../authz/check";
import type { Permission } from "../authz/permissions";
import type { Actor } from "../auth/session";

/**
 * Agent API keys made in Settings → Integrations. The key is shown once; only its SHA-256 hash is
 * stored. A key acts as the staff member who made it (so the audit log names them), never with
 * more than that person's permissions, and a WRITE key only with the permissions below.
 */
export const WRITE_PERMISSIONS: readonly Permission[] = ["customers.read", "customers.write", "jobs.read", "jobs.write", "plans.write", "support.manage", "website.publish"];
const PREFIX = "ssk_";

export const hashKey = (key: string) => createHash("sha256").update(key).digest("hex");

export async function createApiKey(actor: Actor, name: string, access: ApiKeyAccess) {
  assertStaffActor(actor, "settings.write");
  const clean = name.trim();
  if (clean.length < 2 || clean.length > 80) throw badRequest("Give the key a name, such as the agent that will use it.");
  const key = `${PREFIX}${randomBytes(32).toString("base64url")}`;
  const row = await prisma.apiKey.create({ data: { name: clean, prefix: key.slice(0, PREFIX.length + 6), keyHash: hashKey(key), access, createdById: actor.userId } });
  await audit(prisma, { actorId: actor.userId, action: "api_key.create", entityType: "ApiKey", entityId: row.id, after: { name: clean, access } });
  return { id: row.id, key };
}

export async function revokeApiKey(actor: Actor, id: string) {
  assertStaffActor(actor, "settings.write");
  const res = await prisma.apiKey.updateMany({ where: { id, revokedAt: null }, data: { revokedAt: new Date() } });
  if (!res.count) throw notFound("That key is already revoked.");
  await audit(prisma, { actorId: actor.userId, action: "api_key.revoke", entityType: "ApiKey", entityId: id });
}

export const listApiKeys = () =>
  prisma.apiKey.findMany({ where: { revokedAt: null }, orderBy: { createdAt: "desc" }, select: { id: true, name: true, prefix: true, access: true, createdAt: true, lastUsedAt: true, createdBy: { select: { name: true } } } });

export type ApiCaller = { id: string; access: ApiKeyAccess; actor: Actor | null };

/** Look up a Settings-made key. Revoked keys, and keys whose creator is no longer active, fail. */
export async function callerForKey(key: string): Promise<ApiCaller | null> {
  if (!key.startsWith(PREFIX)) return null;
  const row = await prisma.apiKey.findUnique({
    where: { keyHash: hashKey(key) },
    include: { createdBy: { include: { role: { include: { permissions: { include: { permission: true } } } } } } },
  });
  if (!row || row.revokedAt) return null;
  const u = row.createdBy;
  if (u.status !== "ACTIVE" || u.kind !== "STAFF") return null;
  if (!row.lastUsedAt || Date.now() - row.lastUsedAt.getTime() > 60_000) {
    await prisma.apiKey.update({ where: { id: row.id }, data: { lastUsedAt: new Date() } }).catch(() => undefined);
  }
  const own = new Set((u.role?.permissions ?? []).map((p) => p.permission.key as Permission));
  const permissions = new Set(row.access === "WRITE" ? WRITE_PERMISSIONS.filter((p) => own.has(p)) : []);
  const actor: Actor = {
    userId: u.id,
    sessionId: `api-key:${row.id}`,
    email: u.email,
    name: `${u.name} (API key "${row.name}")`,
    kind: "STAFF",
    roleKey: u.role?.key ?? null,
    permissions,
    mfaEnabled: true,
    mfaVerified: true,
    mfaEnrollmentRequired: false,
    driverId: null,
    memberships: [],
    locationIds: [],
  };
  return { id: row.id, access: row.access, actor };
}
