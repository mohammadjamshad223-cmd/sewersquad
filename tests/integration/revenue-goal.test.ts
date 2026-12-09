import { beforeAll, describe, expect, it } from "vitest";
import { resetDb, seedRbac, staff, org, sentInvoice, today } from "./helpers";
import { monthlyRevenueGoal } from "@/server/services/analytics";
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
});
