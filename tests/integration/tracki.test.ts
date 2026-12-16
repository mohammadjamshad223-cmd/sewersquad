import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

process.env.TRACKI_CLIENT_ID = "client-1";
process.env.TRACKI_CLIENT_SECRET = "secret-1";

const { prisma, resetDb, seedRbac, staff, org, job, today } = await import("./helpers");
const { connectTracki, pollTracki, signInTracki, truckPositions } = await import("@/server/integrations/tracki");
const { customerTruckForJob } = await import("@/server/services/truck-tracking");
const { addDays } = await import("@/lib/dates");

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
const fix = (lat: number, lng: number) => [{ device_id: 4242, lat, lng, time: Math.floor(Date.now() / 1000), speed: 50, speed_unit: "km/h", battery: 80 }];

describe("Tracki truck tracking", () => {
  let admin: Awaited<ReturnType<typeof staff>>, A: Awaited<ReturnType<typeof org>>, truckId: string;
  const calls: { url: string; init?: RequestInit }[] = [];
  let queue: Response[] = [];
  beforeAll(async () => {
    await resetDb();
    await seedRbac();
    admin = await staff("admin");
    A = await org("Tracked Co", { locations: 1 });
    await prisma.serviceLocation.update({ where: { id: A.locations[0]!.id }, data: { latitude: 29.76, longitude: -95.37 } });
    truckId = (await prisma.vehicle.create({ data: { unitNumber: "Truck 1", tankCapacityGallons: 2500 } })).id;
    vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => { calls.push({ url, init }); return queue.shift() ?? json({ error: "unexpected" }, 500); }));
  });
  afterEach(() => { calls.length = 0; });

  it("connects, links the only tracker to the only truck and stores its position", async () => {
    queue = [json({ access_token: "at-1", refresh_token: "rt-1", expires_in: "3600" }), json({ account_id: 77 }), json(fix(29.7, -95.4))];
    await connectTracki("code-1", admin.userId);
    expect(JSON.parse(String(calls[0]!.init?.body))).toMatchObject({ client_id: "client-1", client_secret: "secret-1", code: "code-1", redirect_uri: "http://localhost:3000/api/tracki/callback" });
    expect(calls[2]!.url).toBe("https://app.trackimo.com/api/v4/accounts/77/locations?limit=50");
    expect(calls[2]!.init?.headers).toMatchObject({ Authorization: "Bearer at-1" });
    const v = await prisma.vehicle.findUniqueOrThrow({ where: { id: truckId } });
    expect(v).toMatchObject({ trackiDeviceId: "4242", lastLat: 29.7, lastLng: -95.4, lastSpeedMph: 31, lastBattery: 80 });
    const stored = await prisma.companySetting.findUniqueOrThrow({ where: { key: "integration.tracki" } });
    expect(JSON.stringify(stored.value)).not.toContain("at-1"); // tokens are encrypted at rest
  });

  it("asks Tracki at most every 30 seconds", async () => {
    await truckPositions();
    await truckPositions();
    expect(calls).toHaveLength(0);
  });

  it("renews an expired token before polling", async () => {
    const row = await prisma.companySetting.findUniqueOrThrow({ where: { key: "integration.tracki" } });
    await prisma.companySetting.update({ where: { key: "integration.tracki" }, data: { value: { ...(row.value as object), expiresAt: Date.now() - 1000 } } });
    queue = [json({ access_token: "at-2", refresh_token: "rt-2", expires_in: 3600 }), json(fix(29.8, -95.3))];
    await pollTracki(true);
    expect(calls[0]!.url).toBe("https://app.trackimo.com/api/v3/oauth2/token/refresh");
    expect(JSON.parse(String(calls[0]!.init?.body))).toMatchObject({ refresh_token: "rt-1" });
    expect(calls[1]!.init?.headers).toMatchObject({ Authorization: "Bearer at-2" });
    expect(await prisma.vehicle.findUniqueOrThrow({ where: { id: truckId } })).toMatchObject({ lastLat: 29.8 });
  });

  it("shows customers the truck only on their service day, until the visit is done", async () => {
    const ids = [A.locations[0]!.id];
    const todayJob = await job(A.locations[0]!.id);
    const t = await customerTruckForJob(ids, todayJob.id);
    expect(t).toMatchObject({ active: true, truck: { name: "Truck 1", lat: 29.8 }, site: { lat: 29.76 } });
    const tomorrow = await job(A.locations[0]!.id, { date: addDays(today(), 1) });
    expect(await customerTruckForJob(ids, tomorrow.id)).toEqual({ active: false });
    await prisma.job.update({ where: { id: todayJob.id }, data: { status: "COMPLETED" } });
    expect(await customerTruckForJob(ids, todayJob.id)).toEqual({ active: false });
    const other = await org("Other Co", { locations: 1 });
    expect(await customerTruckForJob([other.locations[0]!.id], (await job(A.locations[0]!.id)).id)).toEqual({ active: false });
  });

  it("renews once and retries when Tracki ends the access token early", async () => {
    queue = [json({ message: "Unauthorized" }, 401), json({ access_token: "at-3", refresh_token: "rt-3", expires_in: 3600 }), json(fix(29.81, -95.31))];
    await pollTracki(true);
    expect(calls.map((c) => c.url)).toEqual([
      "https://app.trackimo.com/api/v4/accounts/77/locations?limit=50",
      "https://app.trackimo.com/api/v3/oauth2/token/refresh",
      "https://app.trackimo.com/api/v4/accounts/77/locations?limit=50",
    ]);
    expect(JSON.parse(String(calls[1]!.init?.body))).toMatchObject({ refresh_token: "rt-2" });
    expect(calls[2]!.init?.headers).toMatchObject({ Authorization: "Bearer at-3" });
    expect(await prisma.vehicle.findUniqueOrThrow({ where: { id: truckId } })).toMatchObject({ lastLat: 29.81 });
  });

  it("renews only once when several pages poll at the same time, and keeps the new token", async () => {
    const row = await prisma.companySetting.findUniqueOrThrow({ where: { key: "integration.tracki" } });
    await prisma.companySetting.update({ where: { key: "integration.tracki" }, data: { value: { ...(row.value as object), expiresAt: Date.now() - 1000 } } });
    const { truckPositions: tp } = await import("@/server/integrations/tracki");
    const refreshes: string[] = [];
    let valid = "rt-3", n = 3;
    vi.mocked(fetch).mockImplementation(async (url: string | URL | Request, init?: RequestInit) => {
      const u = String(url);
      calls.push({ url: u, init });
      if (u.endsWith("/token/refresh")) {
        const rt = JSON.parse(String(init?.body)).refresh_token as string;
        refreshes.push(rt);
        // A refresh token works once, like Tracki's.
        if (rt !== valid) return json({ code: "401", message: "User is not authorized" }, 401);
        n += 1;
        valid = `rt-${n}`;
        return json({ access_token: `at-${n}`, refresh_token: valid, expires_in: 3600 });
      }
      return json(fix(29.82, -95.32));
    });
    try {
      await Promise.all([pollTracki(true), pollTracki(true), pollTracki(true)]);
      expect(refreshes).toEqual(["rt-3"]);
      const stored = (await prisma.companySetting.findUniqueOrThrow({ where: { key: "integration.tracki" } })).value as { error: string | null };
      expect(stored.error ?? null).toBeNull();
      // The renewed token survives: the next renewal uses rt-4 and works.
      await prisma.companySetting.update({ where: { key: "integration.tracki" }, data: { value: { ...(stored as object), expiresAt: Date.now() - 1000 } } });
      await pollTracki(true);
      expect(refreshes).toEqual(["rt-3", "rt-4"]);
      await tp();
    } finally {
      vi.mocked(fetch).mockImplementation(async (url: string | URL | Request, init?: RequestInit) => { calls.push({ url: String(url), init }); return queue.shift() ?? json({ error: "unexpected" }, 500); });
    }
  });

  it("records a sign-out from Tracki for Settings instead of failing the page", async () => {
    queue = [json({ message: "Unauthorized" }, 401), json({ code: "401", message: "User is not authorized" }, 401)];
    await pollTracki(true);
    const row = await prisma.companySetting.findUniqueOrThrow({ where: { key: "integration.tracki" } });
    expect((row.value as { error: string }).error).toMatch(/Sign in to Tracki again/);
  });

  it("signs in with the Tracki email and password, gets a code with that session and keeps no password", async () => {
    const login = new Response(JSON.stringify({}), { status: 200, headers: [["Set-Cookie", "JSESSIONID=sess-1; Path=/; HttpOnly"], ["Set-Cookie", "AWSALBAPP-1=_remove_; Path=/"]] });
    const auth = new Response(null, { status: 302, headers: { Location: "https://portal.example/api/tracki/callback?code=code-9" } });
    queue = [json({ message: "Invalid username or password" }, 401), login, auth, json({ access_token: "at-9", refresh_token: "rt-9", expires_in: "3600" }), json({ account_id: 77 }), json(fix(29.9, -95.2))];
    await signInTracki("owner@example.com", "hunter2-secret", admin.userId);
    expect(JSON.parse(String(calls[0]!.init?.body))).toMatchObject({ whitelabel: "TRACKI", username: "owner@example.com" });
    expect(JSON.parse(String(calls[1]!.init?.body))).toMatchObject({ whitelabel: "TRACKIMO" });
    expect(calls[2]!.url).toMatch(/^https:\/\/app\.trackimo\.com\/api\/v4\/oauth2\/auth\?.*client_id=client-1/);
    expect(calls[2]!.init?.headers).toMatchObject({ Cookie: "JSESSIONID=sess-1" });
    expect(JSON.parse(String(calls[3]!.init?.body))).toMatchObject({ code: "code-9" });
    expect(await prisma.vehicle.findUniqueOrThrow({ where: { id: truckId } })).toMatchObject({ lastLat: 29.9 });
    const stored = await prisma.companySetting.findUniqueOrThrow({ where: { key: "integration.tracki" } });
    expect(JSON.stringify(stored.value)).not.toContain("hunter2");
  });

  it("says plainly when the Tracki password is wrong", async () => {
    queue = [401, 401, 401, 401].map(() => json({ message: "Invalid username or password" }, 401));
    await expect(signInTracki("owner@example.com", "nope", admin.userId)).rejects.toThrow(/email or password is wrong/);
  });
});
