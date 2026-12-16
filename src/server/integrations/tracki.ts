import "server-only";
import { prisma } from "../db";
import { env, integrations } from "../env";
import { decryptString, encryptString } from "../crypto";
import { logger } from "../logger";

/**
 * Tracki (Trackimo) GPS tracker in the service truck. The owner signs in to Tracki once from
 * Settings (the password is used for that one sign-in and never stored); the portal keeps the
 * resulting OAuth tokens, renews them itself, and reads the trackers' latest positions, at most every POLL_MS, and keeps
 * them on the matching Vehicle. API reference: https://app.trackimo.com/api/v3/api-docs
 */
const BASE = "https://app.trackimo.com";
const SCOPE = "locations,devices,accounts";
const KEY = "integration.tracki";
export const POLL_MS = 30_000;

type Stored = { access: string; refresh: string | null; expiresAt: number; accountId: string; connectedAt: string; polledAt?: number; error?: string | null };

export const trackiRedirectUri = () => `${env().APP_URL.replace(/\/$/, "")}/api/tracki/callback`;

export function trackiAuthorizeUrl(state: string) {
  const q = new URLSearchParams({ client_id: env().TRACKI_CLIENT_ID!, redirect_uri: trackiRedirectUri(), scope: SCOPE, response_type: "code", state });
  return `${BASE}/oauth2/auth?${q}`;
}

async function load(): Promise<Stored | null> {
  const row = await prisma.companySetting.findUnique({ where: { key: KEY } });
  return (row?.value as Stored | undefined) ?? null;
}
async function save(v: Stored, updatedById?: string) {
  await prisma.companySetting.upsert({ where: { key: KEY }, create: { key: KEY, value: v, updatedById }, update: { value: v, ...(updatedById ? { updatedById } : {}) } });
}

/**
 * Change only the given fields of the stored connection. Several pages poll at once, so writing a
 * whole copy that was read earlier could put back tokens another request had already renewed.
 */
async function patch(fields: Partial<Pick<Stored, "polledAt" | "error">>) {
  await prisma.$executeRaw`UPDATE "CompanySetting" SET value = value || ${JSON.stringify(fields)}::jsonb, "updatedAt" = now() WHERE key = ${KEY}`;
}

/** Postgres advisory-lock id for renewing Tracki tokens, so only one request renews at a time. */
const REFRESH_LOCK = 7_211_401;

type TokenResponse = { access_token?: string; refresh_token?: string; expires_in?: string | number };

async function tokenRequest(path: string, body: Record<string, string>): Promise<TokenResponse> {
  const res = await fetch(`${BASE}${path}`, { method: "POST", headers: { "Content-Type": "application/json", Accept: "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(15_000) });
  const text = await res.text();
  if (!res.ok) throw Object.assign(new Error(`Tracki ${res.status}: ${text.slice(0, 200)}`), { status: res.status });
  return JSON.parse(text) as TokenResponse;
}

const expiry = (t: TokenResponse) => Date.now() + Math.max(60, Number(t.expires_in) || 3600) * 1000;

const WHITELABELS = ["TRACKI", "TRACKIMO", "TRACKI_PLUS", "MYTRACKI"] as const;
const cookiesOf = (res: Response) => res.headers.getSetCookie().map((c) => c.split(";")[0]!).filter((c) => !c.endsWith("=_remove_"));

/**
 * Tracki has no "Allow" page any more: an authorization code is issued only to a signed-in session.
 * So sign in with the owner's Tracki email and password (sent to Tracki only, never stored), ask
 * for a code with that session, and swap it for tokens like the redirect flow would.
 */
export async function signInTracki(username: string, password: string, actorId: string) {
  const e = env();
  let cookies: string[] | null = null;
  for (const whitelabel of WHITELABELS) {
    const res = await fetch(`${BASE}/api/internal/v2/user/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ username, password, whitelabel, remember_me: true, client_id: e.TRACKI_CLIENT_ID }),
      signal: AbortSignal.timeout(15_000),
    });
    if (res.ok) { cookies = cookiesOf(res); break; }
    const text = await res.text();
    if (res.status !== 401) throw new Error(`Tracki sign-in failed (${res.status}): ${text.slice(0, 200)}`);
  }
  if (!cookies) throw Object.assign(new Error("Tracki says that email or password is wrong. Use the same ones you use in the Tracki app."), { userFacing: true });
  const q = new URLSearchParams({ response_type: "code", client_id: e.TRACKI_CLIENT_ID!, redirect_uri: trackiRedirectUri(), scope: SCOPE });
  const res = await fetch(`${BASE}/api/v4/oauth2/auth?${q}`, { headers: { Cookie: cookies.join("; "), Accept: "application/json" }, redirect: "manual", signal: AbortSignal.timeout(15_000) });
  const text = await res.text();
  const fromUrl = (u: string | null) => { try { return u ? new URL(u, BASE).searchParams.get("code") : null; } catch { return null; } };
  let code = fromUrl(res.headers.get("location"));
  if (!code) { try { const b = JSON.parse(text) as { code?: string }; code = b.code ?? null; } catch { code = fromUrl(text.trim()); } }
  if (!code) throw new Error(`Tracki signed in but didn't give the portal access (${res.status}): ${text.slice(0, 200)}. Check the Client ID and Redirect URL in your Tracki developer app.`);
  await connectTracki(code, actorId);
}

/** OAuth callback: swap the code for tokens and remember which Tracki account they belong to. */
export async function connectTracki(code: string, actorId: string) {
  const e = env();
  const t = await tokenRequest("/api/v3/oauth2/token", { client_id: e.TRACKI_CLIENT_ID!, client_secret: e.TRACKI_CLIENT_SECRET!, code, redirect_uri: trackiRedirectUri(), grant_type: "authorization_code" });
  if (!t.access_token) throw new Error("Tracki didn't return an access token.");
  const user = await api<{ account_id?: number }>(t.access_token, "/api/v3/user");
  if (!user.account_id) throw new Error("Tracki didn't say which account this is.");
  await save({ access: encryptString(t.access_token), refresh: t.refresh_token ? encryptString(t.refresh_token) : null, expiresAt: expiry(t), accountId: String(user.account_id), connectedAt: new Date().toISOString(), error: null }, actorId);
  await pollTracki(true);
}

export async function disconnectTracki() {
  await prisma.companySetting.deleteMany({ where: { key: KEY } });
}

async function api<T>(token: string, path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`, { headers: { Authorization: `Bearer ${token}`, Accept: "application/json" }, signal: AbortSignal.timeout(15_000) });
  const text = await res.text();
  if (!res.ok) throw Object.assign(new Error(`Tracki ${res.status}: ${text.slice(0, 200)}`), { status: res.status });
  return JSON.parse(text) as T;
}

async function accessToken(s: Stored, force = false): Promise<string> {
  if (!s.refresh || (!force && s.expiresAt > Date.now() + 60_000)) return decryptString(s.access);
  const staleAccess = s.access;
  // One renewal at a time: Tracki's refresh token works once, so a second request renewing with
  // the same one would be refused and could leave the portal signed out.
  return prisma.$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(${REFRESH_LOCK})`;
      const row = await tx.companySetting.findUnique({ where: { key: KEY } });
      const cur = row?.value as Stored | undefined;
      if (!cur) throw new Error("Tracki was disconnected.");
      // Another request renewed while this one waited: use its token.
      if (cur.access !== staleAccess && cur.expiresAt > Date.now() + 60_000) {
        Object.assign(s, cur);
        return decryptString(cur.access);
      }
      if (!cur.refresh) return decryptString(cur.access);
      const e = env();
      const t = await tokenRequest("/api/v3/oauth2/token/refresh", { client_id: e.TRACKI_CLIENT_ID!, client_secret: e.TRACKI_CLIENT_SECRET!, refresh_token: decryptString(cur.refresh), grant_type: "refresh_token" });
      if (!t.access_token) throw new Error("Tracki didn't renew the access token.");
      const next: Stored = { ...cur, access: encryptString(t.access_token), refresh: t.refresh_token ? encryptString(t.refresh_token) : cur.refresh, expiresAt: expiry(t) };
      await tx.companySetting.update({ where: { key: KEY }, data: { value: next } });
      Object.assign(s, next);
      return t.access_token;
    },
    { timeout: 30_000, maxWait: 30_000 },
  );
}

type TrackiLocation = { device_id: number; lat: number; lng: number; time: number; speed?: number; speed_unit?: string; battery?: number };

const toDate = (t: number) => new Date(t > 1e12 ? t : t * 1000);
const toMph = (speed?: number, unit?: string) => (speed == null ? null : Math.round(/km/i.test(unit ?? "") ? speed * 0.621371 : speed));

/**
 * Refresh truck positions from Tracki unless they were fetched in the last POLL_MS. Safe to call
 * from every page view: a failure is recorded for Settings and never thrown at the caller.
 */
export async function pollTracki(force = false) {
  if (!integrations.tracki()) return;
  const s = await load();
  if (!s || (!force && s.polledAt && Date.now() - s.polledAt < POLL_MS)) return;
  s.polledAt = Date.now();
  await patch({ polledAt: s.polledAt });
  try {
    const path = `/api/v4/accounts/${s.accountId}/locations?limit=50`;
    const token = await accessToken(s);
    let fixes: TrackiLocation[];
    try {
      fixes = await api<TrackiLocation[]>(token, path);
    } catch (err) {
      // Tracki can end an access token early: renew once and try again before giving up.
      if ((err as { status?: number }).status !== 401 || !s.refresh) throw err;
      fixes = await api<TrackiLocation[]>(await accessToken(s, true), path);
    }
    const vehicles = await prisma.vehicle.findMany({ where: { status: { not: "OUT_OF_SERVICE" } }, select: { id: true, trackiDeviceId: true } });
    // One tracker and one truck: link them without asking.
    if (fixes.length === 1 && vehicles.length === 1 && !vehicles[0]!.trackiDeviceId) {
      await prisma.vehicle.update({ where: { id: vehicles[0]!.id }, data: { trackiDeviceId: String(fixes[0]!.device_id) } });
    }
    for (const f of fixes) {
      if (typeof f.lat !== "number" || typeof f.lng !== "number" || (f.lat === 0 && f.lng === 0)) continue;
      await prisma.vehicle.updateMany({ where: { trackiDeviceId: String(f.device_id) }, data: { lastLat: f.lat, lastLng: f.lng, lastFixAt: toDate(f.time), lastSpeedMph: toMph(f.speed, f.speed_unit), lastBattery: f.battery ?? null } });
    }
    if (s.error) await patch({ error: null });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const status = (err as { status?: number }).status;
    logger.warn("tracki.poll_failed", { error: message });
    await patch({ error: status === 401 || status === 400 ? "Tracki signed the portal out. Sign in to Tracki again in Settings → Integrations." : message });
  }
}

export async function trackiStatus() {
  const s = await load();
  return s ? { connected: true, connectedAt: s.connectedAt, error: s.error ?? null, polledAt: s.polledAt ?? null } : { connected: false as const };
}

export type TruckPosition = { id: string; name: string; lat: number; lng: number; fixAt: string; speedMph: number | null };

/** Latest known position of each tracked truck (optionally just one). */
export async function truckPositions(vehicleId?: string | null): Promise<TruckPosition[]> {
  await pollTracki();
  const rows = await prisma.vehicle.findMany({ where: { trackiDeviceId: { not: null }, lastLat: { not: null }, ...(vehicleId ? { id: vehicleId } : {}) }, select: { id: true, unitNumber: true, lastLat: true, lastLng: true, lastFixAt: true, lastSpeedMph: true } });
  return rows.map((v) => ({ id: v.id, name: v.unitNumber, lat: v.lastLat!, lng: v.lastLng!, fixAt: v.lastFixAt!.toISOString(), speedMph: v.lastSpeedMph }));
}
