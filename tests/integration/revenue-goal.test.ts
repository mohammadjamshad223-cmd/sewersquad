import { beforeAll, describe, expect, it } from "vitest";
import { resetDb, seedRbac, staff, org, sentInvoice, today } from "./helpers";
import { monthlyRevenueGoal, recurringForecast } from "@/server/services/analytics";
import { createPlan } from "@/server/services/plans";
import { addDays } from "@/lib/dates";
import { prisma } from "./helpers";
import { updateSetting, getSetting } from "@/server/services/settings";

describe("monthly revenue goal", () => {
  beforeAll(async () => {
    await resetDb();
    await seedRbac();
  });

  it("has no goal until one is set, and totals this month's revenue day by day", async () => {
    const before = await monthlyRevenueGoal();
    expect(before.goalCents).toBe(0);
    expect(before.daily).toHaveLength(Number(today().slice(8, 10)));

    const { org: o } = await org();
    await sentInvoice(o.id, null, 120_000);
    await sentInvoice(o.id, null, 30_000, { status: "DRAFT" }); // drafts don't count
    const admin = await staff("admin");
    await updateSetting("billing", { ...(await getSetting("billing")), monthlyRevenueGoal: 5000 }, admin.userId);

    const g = await monthlyRevenueGoal();
    expect(g.goalCents).toBe(500_000);
    expect(g.revenueCents - before.revenueCents).toBe(120_000);
    expect(g.daily.at(-1)!.totalCents).toBe(g.revenueCents);
    expect(g.projectedCents).toBeGreaterThanOrEqual(g.revenueCents);
  });

  it("forecasts revenue from recurring plans: the scheduled job plus the visits the plans will create", async () => {
    const admin = await staff("admin");
    const { locations: [a, b] } = await org("Forecast Co", { locations: 2 });
    await prisma.serviceLocation.update({ where: { id: b!.id }, data: { manifestFee: "CITY_OF_HOUSTON" } });
    const start = addDays(today(), 3);
    const base = { name: "Every 30 days", serviceType: "GREASE_TRAP_PUMPING" as const, unit: "DAY" as const, interval: 30, anchor: "FIXED_CALENDAR" as const, startDate: start, preferredWindowStart: null, preferredWindowEnd: null };
    // $300 flat, no manifest fee: 3 visits in the window (one real job, two planned).
    await createPlan(admin, { ...base, locationId: a!.id, assetIds: [a!.asset.id], pricingModel: "FLAT_RATE", flatPrice: "300" });
    // $0.30/gal on a 1,000 gal trap = $300, raised to the $400 minimum, plus the 4% City of Houston fee.
    await createPlan(admin, { ...base, locationId: b!.id, assetIds: [b!.asset.id], pricingModel: "PER_GALLON", perGallonPrice: "0.30", minimumCharge: "400" });
    // No price on the plan: counted, but not guessed.
    await createPlan(admin, { ...base, locationId: a!.id, assetIds: [a!.asset.id], pricingModel: "FLAT_RATE" });

    const f = await recurringForecast(today(), addDays(start, 60), today());
    expect(f.visits).toBe(9);
    expect(f.unpriced).toBe(3);
    expect(f.cents).toBe(3 * 30_000 + 3 * 41_600);

    const g = await monthlyRevenueGoal();
    expect(g.forecast.visits).toBeGreaterThanOrEqual(0);
  });
});
