import "server-only";
import { z } from "zod";
import type { CallOutcome, Prisma } from "@prisma/client";
import { prisma } from "../db";
import { audit } from "../audit";
import { badRequest, notFound } from "../errors";
import { assertStaffActor } from "../authz/check";
import type { Actor } from "../auth/session";
import { isDateKey, dateFromKey } from "@/lib/dates";
import { createLead } from "./leads";

/**
 * Lead lists: businesses to cold-call for new work. Usually an AI agent adds a list each day
 * (POST /api/v1/lead-lists); the office checks each one off with what happened on the call.
 */

export const OUTCOMES: { value: CallOutcome; label: string; tone: "success" | "warning" | "danger" | "info" | "neutral"; reached: boolean }[] = [
  { value: "ANSWERED", label: "Answered", tone: "success", reached: true },
  { value: "NO_ANSWER", label: "No answer", tone: "warning", reached: true },
  { value: "VOICEMAIL", label: "Left voicemail", tone: "warning", reached: true },
  { value: "CALL_BACK", label: "Call back", tone: "info", reached: true },
  { value: "INTERESTED", label: "Interested", tone: "success", reached: true },
  { value: "NOT_INTERESTED", label: "Not interested", tone: "neutral", reached: true },
  { value: "WRONG_NUMBER", label: "Wrong number", tone: "danger", reached: true },
];
export const OUTCOME_LABEL: Record<CallOutcome, string> = { NOT_CALLED: "Not called", ...Object.fromEntries(OUTCOMES.map((o) => [o.value, o.label])) } as Record<CallOutcome, string>;
/** They picked up (or we otherwise spoke to someone). */
export const ANSWERED: CallOutcome[] = ["ANSWERED", "CALL_BACK", "INTERESTED", "NOT_INTERESTED"];

const opt = (max: number) => z.string().trim().max(max).optional().transform((v) => v || null);

export const businessSchema = z.object({
  businessName: z.string().trim().min(1, "Business name is required.").max(200),
  contactName: opt(200),
  phone: opt(40),
  email: opt(200),
  address: opt(300),
  website: opt(300),
  notes: opt(2000),
});
export type BusinessInput = z.input<typeof businessSchema>;

export const callListSchema = z.object({
  name: z.string().trim().min(2, "Name the list.").max(120),
  notes: opt(2000),
  businesses: z.array(businessSchema).max(500, "At most 500 businesses per list."),
});

const digits = (p: string | null) => (p ? p.replace(/\D/g, "").slice(-10) : "");
const nameKey = (n: string) => n.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

async function insertEntries(tx: Prisma.TransactionClient, listId: string, items: z.infer<typeof businessSchema>[]) {
  const existing = await tx.callListEntry.findMany({ where: { listId }, select: { businessName: true, phone: true, address: true, sortOrder: true } });
  // A duplicate has the same phone number; without a phone to compare, the same name (and the
  // same address when both have one). Two branches of a chain with their own numbers both stay.
  const kept: { phone: string; name: string; address: string }[] = existing.map((e) => ({ phone: digits(e.phone), name: nameKey(e.businessName), address: nameKey(e.address ?? "") }));
  let order = existing.reduce((m, e) => Math.max(m, e.sortOrder), 0);
  const fresh = items.filter((b) => {
    const c = { phone: digits(b.phone), name: nameKey(b.businessName), address: nameKey(b.address ?? "") };
    const dup = kept.some((k) => (k.phone && c.phone ? k.phone === c.phone : k.name === c.name && (!k.address || !c.address || k.address === c.address)));
    if (dup) return false;
    kept.push(c);
    return true;
  });
  if (fresh.length) await tx.callListEntry.createMany({ data: fresh.map((b) => ({ ...b, listId, sortOrder: ++order })) });
  return { added: fresh.length, skipped: items.length - fresh.length };
}

export async function createCallList(actor: Actor, input: z.input<typeof callListSchema>, source: "api" | "manual" = "manual") {
  assertStaffActor(actor, "support.manage");
  const v = callListSchema.parse(input);
  return prisma.$transaction(async (tx) => {
    const list = await tx.callList.create({ data: { name: v.name, notes: v.notes, source, createdById: actor.userId } });
    const r = await insertEntries(tx, list.id, v.businesses);
    await audit(tx, { actorId: actor.userId, action: "call_list.create", entityType: "CallList", entityId: list.id, after: { name: v.name, source, ...r } });
    return { id: list.id, ...r };
  });
}

export async function addBusinesses(actor: Actor, listId: string, businesses: BusinessInput[]) {
  assertStaffActor(actor, "support.manage");
  const items = z.array(businessSchema).min(1).max(500).parse(businesses);
  return prisma.$transaction(async (tx) => {
    if (!(await tx.callList.count({ where: { id: listId } }))) throw notFound("Lead list not found.");
    const r = await insertEntries(tx, listId, items);
    await tx.callList.update({ where: { id: listId }, data: { updatedAt: new Date() } });
    return r;
  });
}

/** Record a call (or undo the check-off with NOT_CALLED). */
export async function logCall(actor: Actor, entryId: string, outcome: CallOutcome, note?: string | null, followUpOn?: string | null) {
  assertStaffActor(actor, "support.manage");
  if (followUpOn && !isDateKey(followUpOn)) throw badRequest("Pick a call-back date.");
  const entry = await prisma.callListEntry.findUnique({ where: { id: entryId } });
  if (!entry) throw notFound("Business not found.");
  const clean = note?.trim().slice(0, 2000) || null;
  await prisma.$transaction(async (tx) => {
    if (outcome === "NOT_CALLED") {
      await tx.callListEntry.update({ where: { id: entryId }, data: { outcome, followUpOn: null } });
    } else {
      await tx.callAttempt.create({ data: { entryId, outcome, note: clean, actorId: actor.userId } });
      await tx.callListEntry.update({
        where: { id: entryId },
        data: { outcome, attempts: { increment: 1 }, lastCalledAt: new Date(), lastCalledById: actor.userId, followUpOn: outcome === "CALL_BACK" && followUpOn ? dateFromKey(followUpOn) : outcome === "CALL_BACK" ? entry.followUpOn : null },
      });
    }
    await audit(tx, { actorId: actor.userId, action: "call_list.call", entityType: "CallListEntry", entityId: entryId, after: { outcome, note: clean, followUpOn } });
  });
}

/** Move an interested business into Leads & inquiries to nurture it like any other lead. */
export async function entryToLead(actor: Actor, entryId: string) {
  const e = await prisma.callListEntry.findUnique({ where: { id: entryId }, include: { list: { select: { name: true } }, calls: { orderBy: { calledAt: "desc" }, take: 5 } } });
  if (!e) throw notFound("Business not found.");
  if (e.leadId) return e.leadId;
  const history = e.calls.map((c) => `${c.calledAt.toISOString().slice(0, 10)} ${OUTCOME_LABEL[c.outcome]}${c.note ? `: ${c.note}` : ""}`).join("\n");
  const lead = await createLead(actor, {
    company: e.businessName,
    name: e.contactName ?? undefined,
    phone: e.phone ?? undefined,
    email: e.email ?? undefined,
    source: "phone",
    message: [`From lead list "${e.list.name}".`, e.address, e.notes, history].filter(Boolean).join("\n"),
    contactedNow: e.attempts > 0,
  });
  await prisma.callListEntry.update({ where: { id: entryId }, data: { leadId: lead.id } });
  return lead.id;
}

export async function setListArchived(actor: Actor, listId: string, archived: boolean) {
  assertStaffActor(actor, "support.manage");
  await prisma.callList.update({ where: { id: listId }, data: { archivedAt: archived ? new Date() : null } });
}

/** Lists with progress counts for the index page and the API. */
export async function callListSummaries(where: Prisma.CallListWhereInput, take = 100, skip = 0) {
  const lists = await prisma.callList.findMany({ where, orderBy: { createdAt: "desc" }, take, skip });
  const counts = await prisma.callListEntry.groupBy({ by: ["listId", "outcome"], where: { listId: { in: lists.map((l) => l.id) } }, _count: true });
  return lists.map((l) => {
    const c = counts.filter((x) => x.listId === l.id);
    const n = (o?: CallOutcome[]) => c.filter((x) => !o || o.includes(x.outcome)).reduce((s, x) => s + x._count, 0);
    return { ...l, total: n(), called: n() - n(["NOT_CALLED"]), answered: n(ANSWERED), interested: n(["INTERESTED"]), callBacks: n(["CALL_BACK"]) };
  });
}

/** "Name, phone, address" per line (comma or tab separated) → businesses, for pasting a list. */
export function parsePastedBusinesses(text: string): BusinessInput[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const parts = line.split(line.includes("\t") ? "\t" : ",").map((p) => p.trim());
      const phoneIdx = parts.findIndex((p, i) => i > 0 && /\d{3}.*\d{4}/.test(p) && p.replace(/\D/g, "").length >= 10 && p.replace(/\D/g, "").length <= 11);
      const phone = phoneIdx > 0 ? parts[phoneIdx] : undefined;
      const rest = parts.filter((_, i) => i > 0 && i !== phoneIdx).join(", ");
      return { businessName: parts[0]!, phone, address: rest || undefined };
    });
}
