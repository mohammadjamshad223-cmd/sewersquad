import { describe, expect, it } from "vitest";
import { nextDueDate, upcomingBills } from "@/lib/fixed-costs";

const bills = [
  { name: "Insurance", amountCents: 198_736, day: 11 },
  { name: "Monthly payment", amountCents: 387_879, day: 12 },
];

describe("fixed cost reminders", () => {
  it("finds the next due date, rolling to next month and clamping short months", () => {
    expect(nextDueDate(11, "2026-12-10")).toBe("2026-12-11");
    expect(nextDueDate(11, "2026-12-11")).toBe("2026-12-11");
    expect(nextDueDate(11, "2026-12-12")).toBe("2027-01-11");
    expect(nextDueDate(31, "2027-02-03")).toBe("2027-02-28");
  });

  it("only shows bills due within the reminder window", () => {
    expect(upcomingBills(bills, "2026-12-07", 3)).toEqual([]);
    expect(upcomingBills(bills, "2026-12-09", 3).map((b) => [b.name, b.daysUntil])).toEqual([["Insurance", 2], ["Monthly payment", 3]]);
    expect(upcomingBills(bills, "2026-12-12", 3).map((b) => [b.name, b.daysUntil])).toEqual([["Monthly payment", 0]]);
    expect(upcomingBills(bills, "2026-12-13", 3)).toEqual([]);
  });
});
