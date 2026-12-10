import Link from "next/link";
import { AlertTriangle, CircleDollarSign, Droplets, Plus, Receipt, TrendingUp, Wallet } from "lucide-react";
import { requireStaffPage, hasPermission } from "@/server/authz/guards";
import { adminKpis, attentionItems, grossProfitByMonth, KPI_PERIODS, monthlyRevenueGoal, type KpiPeriod } from "@/server/services/analytics";
import { companyTimeZone, getSetting } from "@/server/services/settings";
import { Button } from "@/components/ui/button";
import { PeriodPicker } from "./period-picker";
import { GoalCard } from "./goal-card";
import { BillReminder } from "./bill-reminder";
import { upcomingBills } from "@/lib/fixed-costs";
import { greeting } from "@/lib/greeting";
import { prisma } from "@/server/db";
import { integrations } from "@/server/env";
import { StopsMap } from "@/components/maps/stops-map";
import { Suspense } from "react";
import { WeatherBadge } from "@/components/portal/weather-card";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Stat } from "@/components/ui/misc";
import { RevenueProfitChart } from "@/components/charts/charts";
import { Delta } from "@/components/portal/delta";
import { addDays, dateFromKey, formatDateKey } from "@/lib/dates";
import { formatCents, formatGallons } from "@/lib/money";
import { SERVICE_TYPE_LABEL } from "@/lib/status";
import { cn } from "@/lib/utils";

export const metadata = { title: "Dashboard" };

const pct = (v: number | null) => (v === null ? "—" : `${v.toFixed(0)}%`);

export default async function AdminDashboard({ searchParams }: { searchParams: Promise<{ period?: string }> }) {
  const actor = await requireStaffPage();
  const fin = hasPermission(actor, "reports.financial");
  const sp = await searchParams;
  const period: KpiPeriod = sp.period && sp.period in KPI_PERIODS ? (sp.period as KpiPeriod) : "month";
  const [k, attention, profit, tz, goal, fixed] = await Promise.all([adminKpis(period), attentionItems(), fin ? grossProfitByMonth(12) : Promise.resolve(null), companyTimeZone(), fin ? monthlyRevenueGoal() : Promise.resolve(null), fin ? getSetting("fixedCosts") : Promise.resolve(null)]);
  const bills = fixed ? upcomingBills(fixed.bills, k.today, fixed.remindDaysBefore) : [];
  const shortDate = (key: string) => new Date(`${key}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
  const reminders = bills.map((b) => ({ name: b.name, amount: formatCents(b.amountCents), daysUntil: b.daysUntil, when: `${b.daysUntil === 0 ? "Due today" : b.daysUntil === 1 ? "Due tomorrow" : `Due in ${b.daysUntil} days`} · ${shortDate(b.due)}` }));
  const upcoming = await prisma.job.findMany({
    where: { scheduledDate: { gte: dateFromKey(k.today), lte: dateFromKey(addDays(k.today, 7)) }, status: { in: ["SCHEDULED", "ASSIGNED", "ACCEPTED", "EN_ROUTE", "ARRIVED", "IN_PROGRESS"] } },
    include: { location: { select: { name: true, city: true } } },
    orderBy: [{ scheduledDate: "asc" }, { priority: "desc" }],
    take: 8,
  });
  const open = attention.filter((a) => a.count > 0 && !["emergencies", "unassigned", "overdueInvoices"].includes(a.key)).map((a) => (a.key === "overdueServices" ? { ...a, href: "/admin/dispatch" } : a));
  // Profit for the chosen period, from the monthly figures (newest first).
  const periodMonths = !profit ? [] : period === "month" ? profit.months.slice(0, 1) : period === "last" ? profit.months.slice(1, 2) : profit.months.filter((m) => m.month.startsWith(k.today.slice(0, 4)));
  const periodProfit = periodMonths.length ? { profitCents: periodMonths.reduce((a, m) => a + m.profitCents, 0), revenueCents: periodMonths.reduce((a, m) => a + m.revenueCents, 0) } : null;
  const margin = periodProfit && periodProfit.revenueCents > 0 ? (periodProfit.profitCents / periodProfit.revenueCents) * 100 : null;
  const firstName = actor.name.trim().split(" ")[0] ?? "";
  const longDate = new Date(`${k.today}T12:00:00Z`).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
  const showTruck = hasPermission(actor, "jobs.read") && integrations.tracki() && integrations.maps() && (await prisma.vehicle.count({ where: { trackiDeviceId: { not: null } } })) > 0;

  return (
    <div className="space-y-6">
      {reminders.length > 0 && <BillReminder items={reminders} total={reminders.length > 1 ? formatCents(bills.reduce((t, b) => t + b.amountCents, 0)) : null} />}
      <header className="space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-[26px] font-semibold leading-tight tracking-tight sm:text-[32px]">{greeting(tz)}{firstName ? `, ${firstName}` : ""}.</h1>
            <p className="mt-1.5 text-[15px] text-muted-foreground">{longDate}</p>
          </div>
          <Suspense fallback={null}><WeatherBadge className="shrink-0" /></Suspense>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          {fin ? <PeriodPicker value={period} options={KPI_PERIODS} /> : <span />}
          {hasPermission(actor, "customers.write") && (
            <Button asChild variant="accent" className="h-10 rounded-xl px-4 text-[14px] font-semibold"><Link href="/admin/new-customer"><Plus /> New customer</Link></Button>
          )}
        </div>
      </header>

      {fin && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Stat size="lg" label="Revenue" value={formatCents(k.revenueMonth.value)} hint={<>{k.periodLabel} · <Delta value={k.revenueMonth.value} previous={k.revenueMonth.previous} label={`vs ${k.compareLabel}`} /></>} icon={CircleDollarSign} tone="success" href="/admin/invoices" />
          <Stat size="lg" label="Cash collected" value={formatCents(k.collectedMonth.value)} hint={<>{k.periodLabel} · <Delta value={k.collectedMonth.value} previous={k.collectedMonth.previous} label={`vs ${k.compareLabel}`} /></>} icon={Wallet} tone="success" href="/admin/payments" />
          <Stat size="lg" label="Outstanding" value={formatCents(k.outstanding.value)} hint={k.outstanding.count ? `${k.outstanding.count} open invoice${k.outstanding.count > 1 ? "s" : ""}${k.overdue.count ? ` · ${k.overdue.count} past due` : ""}` : "All paid up"} icon={Receipt} tone={k.overdue.value ? "warning" : "success"} href="/admin/invoices?status=OPEN" />
          <Stat size="lg" label="Operating profit" value={periodProfit ? formatCents(periodProfit.profitCents) : "—"} hint={periodProfit ? `${k.periodLabel} · ${pct(margin)} margin after disposal & other costs` : k.periodLabel} icon={TrendingUp} tone="success" href="/admin/profit" />
          {goal && <GoalCard goal={goal} canEditGoal={hasPermission(actor, "settings.write")} />}
        </div>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-6">
          {profit && (
            <Card>
              <CardHeader
                title="Revenue performance"
                description={profit.centsPerGallon === null ? "Add disposal-site bills (Disposal → Fees & bills) so disposal cost is counted in profit." : undefined}
                action={<span className="flex items-center gap-3 text-[13px]"><span className="text-muted-foreground">Last 6 months</span><Link href="/admin/profit" className="font-medium text-brand hover:underline">Details</Link></span>}
              />
              <CardBody>
                <RevenueProfitChart data={profit.months.slice(0, 6).reverse().map((m) => ({ label: new Date(`${m.month}-01T00:00:00Z`).toLocaleDateString("en-US", { month: "short", year: "2-digit", timeZone: "UTC" }), revenueCents: m.revenueCents, profitCents: m.profitCents }))} />
              </CardBody>
            </Card>
          )}
        </div>

        <div className="space-y-6">
          {showTruck && (
            <Card>
              <CardHeader title="Truck location" action={<Link href="/admin/truck-location" className="text-[13px] font-medium text-brand hover:underline">Full map</Link>} />
              <CardBody className="pt-0"><StopsMap points={[]} height={220} label="Live truck location" liveUrl="/api/tracking/trucks" /></CardBody>
            </Card>
          )}
          <Card>
            <CardHeader title="This week" action={<Link href="/admin/dispatch" className="text-[13px] font-medium text-brand hover:underline">Dispatch board</Link>} />
            <CardBody className="space-y-3 pt-0">
              <div className="grid grid-cols-2 gap-3 text-center">
                <Link href="/admin/dispatch" className="rounded-lg border p-3 hover:border-brand/30"><p className="text-xl font-semibold tabular-nums">{k.scheduledToday}</p><p className="text-[12px] text-muted-foreground">Jobs today</p></Link>
                <div className="rounded-lg border p-3"><p className="flex items-center justify-center gap-1 text-xl font-semibold tabular-nums"><Droplets className="h-4 w-4 text-brand" />{formatGallons(k.gallonsMonth.value).replace(/ gal$/, "")}</p><p className="text-[12px] text-muted-foreground">Gallons this month</p></div>
              </div>
              <ul className="divide-y text-[14px]">
                {upcoming.map((j) => (
                  <li key={j.id} className="flex items-center justify-between gap-3 py-2">
                    <Link href={`/admin/jobs/${j.id}`} className="min-w-0 hover:text-brand"><span className="block truncate font-medium">{j.location.name}</span><span className="block truncate text-[12px] text-muted-foreground">{SERVICE_TYPE_LABEL[j.serviceType]} · {j.location.city}</span></Link>
                    <span className="shrink-0 text-[13px] tabular-nums text-muted-foreground">{formatDateKey(j.scheduledDate, "weekday")}</span>
                  </li>
                ))}
                {upcoming.length === 0 && <li className="py-4 text-center text-muted-foreground">Nothing scheduled this week.</li>}
              </ul>
            </CardBody>
          </Card>
          {open.length > 0 && (
            <Card>
              <CardHeader title="Needs attention" />
              <CardBody className="space-y-1 p-2">
                {open.map((a) => (
                  <Link key={a.key} href={a.href} className="flex items-center justify-between gap-3 rounded-md px-3 py-2.5 text-sm hover:bg-subtle">
                    <span className="flex items-center gap-2"><AlertTriangle className={cn("h-4 w-4", a.tone === "danger" ? "text-danger" : "text-warning")} aria-hidden />{a.label}</span>
                    <Badge tone={a.tone}>{a.count}</Badge>
                  </Link>
                ))}
              </CardBody>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
