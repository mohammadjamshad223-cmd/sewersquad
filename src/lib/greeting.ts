/** "Good morning" / "Good afternoon" / "Good evening" at the given time zone's local time. */
export function greeting(timeZone: string, now: Date = new Date()) {
  const h = Number(new Intl.DateTimeFormat("en-US", { timeZone, hour: "numeric", hourCycle: "h23" }).format(now));
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}
