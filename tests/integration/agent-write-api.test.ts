import { beforeAll, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { prisma, resetDb, seedRbac, staff, today } from "./helpers";
import { GET as listCustomers, POST as postCustomer } from "@/app/api/v1/customers/route";
import { PATCH as patchCustomer } from "@/app/api/v1/customers/[id]/route";
import { POST as postLocation } from "@/app/api/v1/customers/[id]/locations/route";
import { POST as postContact } from "@/app/api/v1/customers/[id]/contacts/route";
import { POST as postJob } from "@/app/api/v1/jobs/route";
import { POST as reschedule } from "@/app/api/v1/jobs/[id]/reschedule/route";
import { POST as cancel } from "@/app/api/v1/jobs/[id]/cancel/route";
import { POST as postLead } from "@/app/api/v1/leads/route";
import { GET as openapi } from "@/app/api/v1/openapi.json/route";
import { createApiKey, hashKey, revokeApiKey } from "@/server/api-v1/keys";
import { addDays } from "@/lib/dates";

type Handler = (r: NextRequest, ctx: { params: Promise<Record<string, string>> }) => Promise<Response>;
const send = (h: Handler, key: string, body: unknown, params: Record<string, string> = {}, method = "POST") =>
  h(new NextRequest("http://localhost:3000/api/v1/x", { method, headers: { authorization: `Bearer ${key}`, "content-type": "application/json", "x-forwarded-for": "10.0.0.9" }, body: JSON.stringify(body) }), { params: Promise.resolve(params) });

describe("agent API writes", () => {
  let admin: Awaited<ReturnType<typeof staff>>, writeKey: string, readKey: string;
  beforeAll(async () => {
    await resetDb();
    await seedRbac();
    admin = await staff("admin");
    writeKey = (await createApiKey(admin, "Sales agent", "WRITE")).key;
    readKey = (await createApiKey(admin, "Reports", "READ")).key;
  });

  it("stores only a hash of the key", async () => {
    const rows = await prisma.apiKey.findMany();
    expect(JSON.stringify(rows)).not.toContain(writeKey);
    expect(writeKey).toMatch(/^ssk_/);
  });

  it("adds a customer with its location, trap and contact, and refuses a duplicate", async () => {
    const res = await send(postCustomer as Handler, writeKey, {
      name: "Taco Town", type: "restaurant", phone: "713-555-0100",
      contact: { name: "Maria Lopez", email: "maria@tacotown.test", phone: "713-555-0101" },
      location: { address_line1: "500 Main St", city: "Houston", zip: "77002", manifest_fee: "city_of_houston", traps: [{ type: "grease_trap", capacity_gallons: 1000 }] },
    });
    expect(res.status).toBe(201);
    const { data } = await res.json();
    expect(data).toMatchObject({ name: "Taco Town", contact_name: "Maria Lopez", email: "maria@tacotown.test", active: true });
    expect(data.locations).toHaveLength(1);
    const loc = await prisma.serviceLocation.findUniqueOrThrow({ where: { id: data.locations[0].id }, include: { assets: true } });
    expect(loc).toMatchObject({ name: "Taco Town", state: "TX", manifestFee: "CITY_OF_HOUSTON" });
    expect(loc.assets[0]).toMatchObject({ type: "GREASE_TRAP", capacityGallons: 1000, placement: "OUTDOOR" });
    const log = await prisma.auditLog.findFirst({ where: { action: "customer.create", entityId: data.id } });
    expect(log?.actorId).toBe(admin.userId);

    const dup = await send(postCustomer as Handler, writeKey, { name: "taco town" });
    expect(dup.status).toBe(409);
    expect((await dup.json()).message).toContain(data.id);
  });

  it("updates a customer and adds locations and contacts", async () => {
    const c = await prisma.organization.findFirstOrThrow({ where: { name: "Taco Town" } });
    const up = await send(patchCustomer as Handler, writeKey, { notes: "Gate code 1234" }, { id: c.id }, "PATCH");
    expect(up.status).toBe(200);
    expect(await prisma.organization.findUniqueOrThrow({ where: { id: c.id } })).toMatchObject({ name: "Taco Town", notes: "Gate code 1234", primaryPhone: "713-555-0100" });
    const loc = await send(postLocation as Handler, writeKey, { name: "Taco Town Heights", address_line1: "12 Yale St", city: "Houston", zip: "77008" }, { id: c.id });
    expect(loc.status).toBe(201);
    expect((await loc.json()).data.customer.locations).toHaveLength(2);
    const con = await send(postContact as Handler, writeKey, { name: "Sam Lee", phone: "713-555-0199", sms_opt_in: true }, { id: c.id });
    expect(con.status).toBe(400); // texting consent needs a source
    expect((await send(postContact as Handler, writeKey, { name: "Sam Lee", phone: "713-555-0199" }, { id: c.id })).status).toBe(201);
    expect((await send(postLocation as Handler, writeKey, { address_line1: "1 A St", city: "Houston", zip: "77002" }, { id: "00000000-0000-0000-0000-000000000000" })).status).toBe(404);
  });

  it("schedules recurring and one-time service, reschedules and cancels", async () => {
    const loc = await prisma.serviceLocation.findFirstOrThrow({ where: { name: "Taco Town" } });
    const rec = await send(postJob as Handler, writeKey, { location_id: loc.id, service_type: "grease_trap_pumping", date: addDays(today(), 3), type: "recurring", interval_days: 90, pricing: "flat_rate", price: 350 });
    expect(rec.status).toBe(201);
    expect((await rec.json()).data).toMatchObject({ recurring: true, status: "scheduled", date: addDays(today(), 3) });
    expect((await send(postJob as Handler, writeKey, { location_id: loc.id, service_type: "grease_trap_pumping", date: addDays(today(), 3), type: "recurring" })).status).toBe(400);

    const one = await (await send(postJob as Handler, writeKey, { location_id: loc.id, service_type: "inspection", date: addDays(today(), 5) })).json();
    expect(one.data.recurring).toBe(false);
    const moved = await send(reschedule as Handler, writeKey, { date: addDays(today(), 7), reason: "Customer asked for next week" }, { id: one.data.id });
    expect((await moved.json()).data.date).toBe(addDays(today(), 7));
    expect((await send(cancel as Handler, writeKey, { reason: "x" }, { id: one.data.id })).status).toBe(400);
    expect((await (await send(cancel as Handler, writeKey, { reason: "Closed for remodel" }, { id: one.data.id })).json()).data.status).toBe("cancelled");
  });

  it("adds leads", async () => {
    const res = await send(postLead as Handler, writeKey, { company: "Burger Barn", phone: "713-555-0123", message: "Wants a quote" });
    expect(res.status).toBe(201);
    expect(await prisma.lead.count({ where: { company: "Burger Barn" } })).toBe(1);
  });

  it("refuses unknown fields, read-only keys, bad keys and revoked keys", async () => {
    expect((await send(postLead as Handler, writeKey, { company: "X", nickname: "y" })).status).toBe(400);
    const ro = await send(postLead as Handler, readKey, { company: "X" });
    expect(ro.status).toBe(403);
    const list = await listCustomers(new NextRequest("http://localhost:3000/api/v1/customers", { headers: { authorization: `Bearer ${readKey}` } }));
    expect(list.status).toBe(200); // read keys still read
    expect((await send(postLead as Handler, "ssk_not-a-real-key", { company: "X" })).status).toBe(401);
    const row = await prisma.apiKey.findFirstOrThrow({ where: { name: "Sales agent" } });
    await revokeApiKey(admin, row.id);
    expect((await send(postLead as Handler, writeKey, { company: "X" })).status).toBe(401);
  });

  it("stops working when the person who made it is deactivated", async () => {
    const other = await staff("admin");
    const { key } = await createApiKey(other, "Temp", "WRITE");
    await prisma.user.update({ where: { id: other.userId }, data: { status: "DEACTIVATED" } });
    expect((await send(postLead as Handler, key, { company: "Y" })).status).toBe(401);
  });

  it("never lets a key do more than its creator can", async () => {
    const accountant = await staff("accounting");
    expect(accountant.permissions.has("customers.write")).toBe(false);
    await prisma.apiKey.create({ data: { name: "acct", prefix: "ssk_ac", keyHash: hashKey("ssk_accounting-key"), access: "WRITE", createdById: accountant.userId } });
    expect((await send(postCustomer as Handler, "ssk_accounting-key", { name: "Should Fail Co" })).status).toBe(403);
  });

  it("publishes an OpenAPI description", async () => {
    const spec = await (await openapi()).json();
    expect(spec.paths["/customers"].post).toBeTruthy();
    expect(spec.paths["/jobs/{id}/cancel"].post).toBeTruthy();
  });
});
