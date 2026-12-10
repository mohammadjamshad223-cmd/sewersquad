"use client";

import * as React from "react";
import { CalendarClock, X } from "lucide-react";

export type ReminderItem = { name: string; amount: string; when: string; daysUntil: number };

/**
 * Slides in at the top-right corner each time the dashboard opens, reminding about bills due
 * soon, then slides away on its own. Hovering or focusing it pauses the timer; × closes it.
 */
export function BillReminder({ items, total }: { items: ReminderItem[]; total: string | null }) {
  const [phase, setPhase] = React.useState<"hidden" | "in" | "out" | "gone">("hidden");
  const [paused, setPaused] = React.useState(false);

  React.useEffect(() => {
    const t = window.setTimeout(() => setPhase("in"), 600);
    return () => window.clearTimeout(t);
  }, []);
  React.useEffect(() => {
    if (phase !== "out") return;
    const t = window.setTimeout(() => setPhase("gone"), 500);
    return () => window.clearTimeout(t);
  }, [phase]);

  if (phase === "gone" || items.length === 0) return null;
  const shown = phase === "in";
  const urgent = items.some((i) => i.daysUntil <= 1);

  return (
    <aside
      role="status"
      aria-label="Upcoming bills"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
      className={`fixed right-4 top-[4.75rem] z-40 w-[calc(100vw-2rem)] max-w-[22rem] overflow-hidden rounded-2xl bg-surface shadow-pop ring-1 ring-border/70 transition-all duration-500 ease-out motion-reduce:transition-opacity sm:right-6 ${
        shown ? "translate-x-0 opacity-100" : "pointer-events-none translate-x-[calc(100%+2rem)] opacity-0 motion-reduce:translate-x-0"
      }`}
    >
      <div className="flex items-start gap-3 p-4 pr-10">
        <span className={`mt-0.5 grid size-9 shrink-0 place-items-center rounded-full ${urgent ? "bg-warning-soft text-warning" : "bg-brand-soft text-brand"}`}>
          <CalendarClock className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-semibold">{items.length === 1 ? "Bill coming up" : "Bills coming up"}</p>
          <ul className="mt-1.5 space-y-1.5">
            {items.map((i) => (
              <li key={i.name} className="text-[13px] leading-snug">
                <span className="flex items-baseline justify-between gap-3">
                  <span className="truncate font-medium">{i.name}</span>
                  <span className="shrink-0 font-semibold tabular-nums">{i.amount}</span>
                </span>
                <span className={i.daysUntil <= 1 ? "text-warning" : "text-muted-foreground"}>{i.when}</span>
              </li>
            ))}
          </ul>
          {total && (
            <p className="mt-2 flex justify-between border-t border-border/60 pt-2 text-[13px]">
              <span className="text-muted-foreground">Total</span>
              <span className="font-semibold tabular-nums">{total}</span>
            </p>
          )}
        </div>
      </div>
      <button type="button" onClick={() => setPhase("out")} className="absolute right-2 top-2 grid size-8 place-items-center rounded-full text-muted-foreground hover:bg-subtle hover:text-foreground" aria-label="Close reminder">
        <X className="size-4" aria-hidden />
      </button>
      {/* Time left before it hides itself; when this bar runs out the reminder slides away. */}
      <div className="h-0.5 bg-subtle" aria-hidden>
        {shown && (
          <div
            className="h-full origin-left animate-reminder-countdown bg-brand/60"
            style={{ animationPlayState: paused ? "paused" : "running" }}
            onAnimationEnd={() => setPhase("out")}
          />
        )}
      </div>
    </aside>
  );
}
