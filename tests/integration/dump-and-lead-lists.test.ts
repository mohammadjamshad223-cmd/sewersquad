import { beforeAll, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { prisma, resetDb, seedRbac, staff, driver } from "./helpers";
import { dumpFacilities, recordDisposal, upsertFacility } from "@/server/services/disposal";
import { entryToLead, logCall, parsePastedBusinesses, callListSummaries } from "@/server/services/call-lists";
import { GET as getLists, POST as postList } from "@/app/api/v1/lead-lists/route";
import { POST as addToList } from "@/app/api/v1/lead-lists/[id]/businesses/route";
import { createApiKey } from "@/server/api-v1/keys";

describe("dump presets", () => {
  let D: Awaited<ReturnType<typeof driver>>, les: string, downstream: string;
  beforeAll(async () => {
    await resetDb();
    await seedRbac();
    D = await driver();
    les = (await prisma.disposalFacility.create({ data: { name: "Liquid Environmental Solutions", addressLine1: "250 Gellhorn Dr", city: "Houston", postalCode: "77013", ratePerGallonCents: "18.5", acceptedWasteTypes: ["Grease trap waste", "Grit trap waste", "Lint trap waste"], ratesByWaste: { "Grease trap waste": "18.5", "Grit trap waste": "29", "Lint trap waste": "29" } } })).id;
    downstream = (await prisma.disposalFacility.create({ data: { name: "Downstream Environmental", addressLine1: "3737 Walnut Bend Ln", city: "Houston", postalCode: "77042", ratePerGallonCents: "15", acceptedWasteTypes: ["Grease trap waste"], ratesByWaste: { "Grease trap waste": "15" } } })).id;
  });
  const dump = (facilityId: string, wasteType: string, gallons: number, ratePerGallon?: string) =>
    recordDisposal(D.actor, { vehicleId: D.vehicle.id, facilityId, disposedAt: new Date().toISOString(), wasteType, gallons, ratePerGallon, adjustmentGallons: 0, facilityAcknowledged: false, jobIds: [] }, null);

  it("prices each waste type from the site's rates", async () => {
    expect((await dump(les, "Grit trap waste", 1000)).totalCostCents).toBe(29000);
    expect((await dump(les, "Grease trap waste", 1000)).totalCostCents).toBe(18500);
    expect((await dump(downstream, "Grease trap waste", 2000)).totalCostCents).toBe(30000);
    expect((await dump(downstream, "Grease trap waste", 100, "0.20")).totalCostCents).toBe(2000); // the ticket price wins
  });

  it("refuses waste a site doesn't take", async () => {
    await expect(dump(downstream, "Grit trap waste", 500)).rejects.toThrow(/only takes grease/);
  });

  it("lists the presets with dollar prices for the dump screen", async () => {
    const f = (await dumpFacilities()).find((x) => x.id === les)!;
    expect(f).toMatchObject({ preset: true, accepts: expect.arrayContaining(["Grit trap waste"]), rates: { "Grit trap waste": "0.29", "Grease trap waste": "0.185" } });
  });

  it("lets the office change a site's per-waste prices", async () => {
    const admin = await staff("admin");
    const f = await prisma.disposalFacility.findUniqueOrThrow({ where: { id: downstream } });
    await upsertFacility(admin, downstream, { name: f.name, addressLine1: f.addressLine1, city: f.city, state: "TX", postalCode: f.postalCode, acceptedWasteTypes: ["Grease trap waste"], status: "ACTIVE" }, { "Grease trap waste": "0.16" });
    expect((await prisma.disposalFacility.findUniqueOrThrow({ where: { id: downstream } })).ratesByWaste).toEqual({ "Grease trap waste": "16" });
  });
});

describe("lead lists", () => {
  let admin: Awaited<ReturnType<typeof staff>>, key: string, listId: string;
  type H = (r: NextRequest, ctx: { params: Promise<Record<string, string>> }) => Promise<Response>;
  const send = (h: H, body: unknown, params: Record<string, string> = {}) =>
    h(new NextRequest("http://localhost:3000/api/v1/x", { method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json" }, body: JSON.stringify(body) }), { params: Promise.resolve(params) });
  beforeAll(async () => {
    await resetDb();
    await seedRbac();
    admin = await staff("admin");
    key = (await createApiKey(admin, "Prospector", "WRITE")).key;
  });

  it("lets an agent add a daily list, skipping duplicates", async () => {
    const res = await send(postList as H, { name: "Heights restaurants", businesses: [
      { name: "Taco Town", phone: "713-555-0100", address: "500 Main St", notes: "Opened in November" },
      { name: "Burger Barn", phone: "(281) 555-0199" },
      { name: "Taco Town 2", phone: "+1 713 555 0100" },
      { name: "Burger Barn", phone: "713-555-0777" },
    ] });
    expect(res.status).toBe(201);
    const { data } = await res.json();
    expect(data).toMatchObject({ added: 3, skipped_duplicates: 1 }); // a second Burger Barn with its own number stays
    listId = data.id;
    const more = await (await send(addToList as H, { businesses: [{ name: "Burger Barn" }, { name: "Pho Place" }] }, { id: listId })).json();
    expect(more.data).toMatchObject({ added: 1, skipped_duplicates: 1 });
    expect((await prisma.callList.findUniqueOrThrow({ where: { id: listId } })).source).toBe("api");
  });

  it("tracks who was reached and whether they answered", async () => {
    const [taco, burger] = await prisma.callListEntry.findMany({ where: { listId }, orderBy: { sortOrder: "asc" } });
    await logCall(admin, burger!.id, "NO_ANSWER");
    await logCall(admin, burger!.id, "CALL_BACK", "Manager in after 2", "2030-01-15");
    await logCall(admin, taco!.id, "INTERESTED", "Wants a quote for 1000 gal trap");
    const b = await prisma.callListEntry.findUniqueOrThrow({ where: { id: burger!.id } });
    expect(b).toMatchObject({ outcome: "CALL_BACK", attempts: 2 });
    expect(b.followUpOn?.toISOString().slice(0, 10)).toBe("2030-01-15");
    const [s] = await callListSummaries({ id: listId });
    expect(s).toMatchObject({ total: 4, called: 2, answered: 2, interested: 1, callBacks: 1 });

    const leadId = await entryToLead(admin, taco!.id);
    const lead = await prisma.lead.findUniqueOrThrow({ where: { id: leadId } });
    expect(lead).toMatchObject({ company: "Taco Town", phone: "713-555-0100" });
    expect(lead.message).toContain("Wants a quote");
    expect(await entryToLead(admin, taco!.id)).toBe(leadId); // only once

    await logCall(admin, taco!.id, "NOT_CALLED");
    expect((await prisma.callListEntry.findUniqueOrThrow({ where: { id: taco!.id } })).outcome).toBe("NOT_CALLED");
  });

  it("returns results to the agent", async () => {
    const res = await getLists(new NextRequest("http://localhost:3000/api/v1/lead-lists", { headers: { authorization: `Bearer ${key}` } }));
    const body = await res.json();
    const burger = body.data[0].businesses.find((b: { name: string }) => b.name === "Burger Barn");
    expect(burger).toMatchObject({ outcome: "call_back", calls: 2, last_note: "Manager in after 2", call_back_on: "2030-01-15" });
  });

  it("reads pasted lists", () => {
    expect(parsePastedBusinesses("Taco Town, 713-555-0100, 500 Main St, Houston\nPho Place\tHouston TX\n\n")).toEqual([
      { businessName: "Taco Town", phone: "713-555-0100", address: "500 Main St, Houston" },
      { businessName: "Pho Place", phone: undefined, address: "Houston TX" },
    ]);
  });
});
