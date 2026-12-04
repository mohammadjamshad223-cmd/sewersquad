import { beforeAll, describe, expect, it } from "vitest";
import { resetDb, seedRbac, staff, org, sentInvoice } from "./helpers";
import { globalSearch } from "@/server/services/search";

describe("global search", () => {
  let admin: Awaited<ReturnType<typeof staff>>, driver: Awaited<ReturnType<typeof staff>>;
  beforeAll(async () => {
    await resetDb();
    await seedRbac();
    admin = await staff("admin");
    driver = await staff("driver");
    const A = await org("Now & Forever Gas", { locations: 1 });
    await sentInvoice(A.org.id, A.locations[0]!.id, 50_000);
  });

  it("finds the customer, its locations and its invoices by customer name", async () => {
    const groups = await globalSearch(admin, "now & forever");
    const titles = Object.fromEntries(groups.map((g) => [g.title, g.rows.length]));
    expect(titles).toMatchObject({ Customers: 1, "Service locations": 1, Invoices: 1 });
  });

  it("ignores one-letter searches and hides what the user can't read", async () => {
    expect(await globalSearch(admin, "n")).toEqual([]);
    const groups = await globalSearch(driver, "now & forever");
    expect(groups.find((g) => g.title === "Invoices")).toBeUndefined();
  });
});
