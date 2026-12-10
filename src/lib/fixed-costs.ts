import { addMonths, diffDays, type DateKey } from "./dates";

export type FixedBill = { name: string; amountCents: number; day: number };
export type UpcomingBill = FixedBill & { due: DateKey; daysUntil: number };

/** The next due date of a bill paid on `day` each month (clamped to short months), on or after `today`. */
export function nextDueDate(day: number, today: DateKey): DateKey {
  const thisMonth = addMonths(`${today.slice(0, 7)}-01`, 0, day);
  return thisMonth >= today ? thisMonth : addMonths(`${today.slice(0, 7)}-01`, 1, day);
}

/** Bills due within `withinDays` days from today (0 = due today), soonest first. */
export function upcomingBills(bills: FixedBill[], today: DateKey, withinDays: number): UpcomingBill[] {
  return bills
    .map((b) => {
      const due = nextDueDate(b.day, today);
      return { ...b, due, daysUntil: diffDays(due, today) };
    })
    .filter((b) => b.daysUntil <= withinDays)
    .sort((a, b) => a.daysUntil - b.daysUntil || a.name.localeCompare(b.name));
}
