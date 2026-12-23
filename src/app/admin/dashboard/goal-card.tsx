import Link from "next/link";
import { formatCents } from "@/lib/money";
import { cn } from "@/lib/utils";
import type { monthlyRevenueGoal } from "@/server/services/analytics";

type Goal = Awaited<ReturnType<typeof monthlyRevenueGoal>>;

const W = 320;
const H = 96;
const PAD = 6;

/** Running revenue total for the month as a small area chart, last point marked. */
function Sparkline({ daily }: { daily: Goal["daily"] }) {
  const max = Math.max(1, ...daily.map((d) => d.totalCents));
  const n = daily.length;
  const x = (i: number) => (n <= 1 ? W - PAD : PAD + (i / (n - 1)) * (W - PAD * 2));
  const y = (v: number) => H - PAD - (v / max) * (H - PAD * 2);
  const pts = n <= 1 ? [`${PAD},${y(daily[0]?.totalCents ?? 0)}`, `${W - PAD},${y(daily[0]?.totalCents ?? 0)}`] : daily.map((d, i) => `${x(i)},${y(d.totalCents)}`);
  const line = `M${pts.join(" L")}`;
  const area = `${line} L${W - PAD},${H - PAD} L${PAD},${H - PAD} Z`;
  const last = daily[n - 1];
  const fmtDay = (k: string) => new Date(`${k}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="h-24 w-full overflow-visible" preserveAspectRatio="none" role="img" aria-label={`Revenue so far this month, ${last ? formatCents(last.totalCents) : "$0.00"}`}>
      <defs>
        <linearGradient id="goal-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="hsl(var(--accent))" stopOpacity="0.35" />
          <stop offset="100%" stopColor="hsl(var(--accent))" stopOpacity="0" />
        </linearGradient>
      </defs>
      <line x1={PAD} x2={W - PAD} y1={H - PAD} y2={H - PAD} stroke="hsl(var(--border))" strokeWidth="1" vectorEffect="non-scaling-stroke" />
      <path d={area} fill="url(#goal-fill)" />
      <path d={line} fill="none" stroke="hsl(var(--accent))" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      {/* Hover targets: one column per day, wider than the line itself. */}
      {daily.map((d, i) => (
        <rect key={d.day} x={n <= 1 ? 0 : x(i) - (W - PAD * 2) / (n - 1) / 2} y={0} width={n <= 1 ? W : (W - PAD * 2) / (n - 1)} height={H} fill="transparent">
          <title>{`${fmtDay(d.day)}: ${formatCents(d.totalCents)} so far`}</title>
        </rect>
      ))}
    </svg>
  );
}

/** Dashboard card: this month's revenue, progress toward the monthly goal, and a running-total sparkline. */
export function GoalCard({ goal, canEditGoal }: { goal: Goal; canEditGoal: boolean }) {
  const { goalCents, revenueCents } = goal;
  const share = goalCents > 0 ? revenueCents / goalCents : 0;
  const daysSoFar = goal.daily.length;
  const evenPace = goalCents > 0 ? daysSoFar / (daysSoFar + goal.daysLeft) : 0;
  const ahead = share >= evenPace;
  const { forecast } = goal;
  const withForecast = revenueCents + forecast.cents;
  const forecastShare = goalCents > 0 ? Math.max(0, Math.min(withForecast / goalCents, 1) - Math.min(share, 1)) : 0;
  return (
    <section aria-label="Monthly revenue goal" className="smoke-card grid items-center gap-5 rounded-2xl bg-surface p-5 shadow-card ring-1 ring-border/60 sm:col-span-2 md:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)_minmax(0,1fr)] md:gap-6">
      <div className="min-w-0">
        <p className="text-[14px] font-medium text-muted-foreground">Monthly revenue · {goal.monthLabel}</p>
        <p className="mt-2 text-[28px] font-semibold leading-none tracking-tight tabular-nums sm:text-[32px]">{formatCents(revenueCents)}</p>
        <p className="mt-2 text-[13px] text-muted-foreground">
          On pace for <span className="font-medium text-foreground tabular-nums">{formatCents(goal.projectedCents)}</span>
        </p>
        <div className="mt-3 border-t border-border/60 pt-3">
          <p className="flex items-baseline justify-between gap-2 text-[13px] text-muted-foreground">
            <span className="flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-accent/35 ring-1 ring-accent/60" aria-hidden />Forecasted revenue</span>
            <span className="text-[15px] font-semibold text-foreground tabular-nums">{formatCents(forecast.cents)}</span>
          </p>
          <p className="mt-1 text-[12px] text-muted-foreground">
            {forecast.visits === 0
              ? "No recurring visits left this month."
              : `${forecast.visits} recurring ${forecast.visits === 1 ? "visit" : "visits"} still scheduled this month`}
            {forecast.unpriced > 0 && <span className="text-warning"> · {forecast.unpriced} without a plan price</span>}
          </p>
        </div>
      </div>

      <div className="min-w-0 md:border-l md:border-border/60 md:pl-6">
        {goalCents > 0 ? (
          <>
            <p className="flex items-baseline justify-between gap-2 text-[14px]">
              <span className="text-muted-foreground">Goal: <span className="font-semibold text-foreground tabular-nums">{formatCents(goalCents).replace(/\.00$/, "")}</span></span>
              {canEditGoal && <Link href="/admin/settings?tab=billing" className="text-[12px] text-brand hover:underline">Edit</Link>}
            </p>
            <div className="relative mt-3 h-2.5 rounded-full bg-subtle" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(Math.min(share, 1) * 100)} aria-label="Progress to monthly goal">
              <div className="flex h-full overflow-hidden rounded-full">
                <div className="h-full bg-accent" style={{ width: `${Math.max(Math.min(share, 1) * 100, share > 0 ? 2 : 0)}%` }} title={`Revenue so far: ${formatCents(revenueCents)}`} />
                {forecastShare > 0 && <div className="h-full border-l-2 border-surface bg-accent/35 dark:border-[#0a0a0b]" style={{ width: `${forecastShare * 100}%` }} title={`Forecasted from recurring plans: ${formatCents(forecast.cents)}`} />}
              </div>
              {share < 1 && goal.daysLeft > 0 && (
                <span className="absolute -top-1 h-[18px] w-0.5 rounded-full bg-muted-foreground/70" style={{ left: `${evenPace * 100}%` }} title="Where you'd be at an even pace today" aria-hidden />
              )}
            </div>
            <p className="mt-2.5 text-[13px] text-muted-foreground">
              {share >= 1 ? (
                <span className="font-medium text-success">Goal reached — {Math.round(share * 100)}%</span>
              ) : (
                <>
                  <span className="font-medium text-foreground tabular-nums">{(share * 100).toFixed(1)}%</span> to goal · {formatCents(goalCents - revenueCents)} to go
                  <span className={cn("ml-1 whitespace-nowrap", ahead ? "text-success" : "text-warning")}>· {ahead ? "ahead of pace" : "behind pace"}</span>
                </>
              )}
            </p>
            {forecast.cents > 0 && (
              <p className="mt-1 text-[12px] text-muted-foreground">
                With forecast: <span className="font-medium text-foreground tabular-nums">{formatCents(withForecast)}</span> · {Math.round((withForecast / goalCents) * 100)}% of goal
              </p>
            )}
          </>
        ) : (
          <div className="text-[14px] text-muted-foreground">
            <p>No monthly goal set yet.</p>
            {canEditGoal && <Link href="/admin/settings?tab=billing" className="mt-1 inline-block font-medium text-brand hover:underline">Set a monthly goal</Link>}
          </div>
        )}
      </div>

      <Sparkline daily={goal.daily} />
    </section>
  );
}
