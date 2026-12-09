"use client";

import { useRouter } from "next/navigation";
import { ChevronDown } from "lucide-react";

/** "This month ▾" — switches the dashboard's headline numbers to another period. */
export function PeriodPicker({ value, options }: { value: string; options: Record<string, string> }) {
  const router = useRouter();
  return (
    <label className="relative inline-flex items-center">
      <span className="sr-only">Period</span>
      <select
        value={value}
        onChange={(e) => router.push(e.target.value === "month" ? "/admin/dashboard" : `/admin/dashboard?period=${e.target.value}`, { scroll: false })}
        className="h-10 appearance-none rounded-xl border bg-surface pl-4 pr-9 text-[14px] font-medium shadow-sm outline-none focus:ring-2 focus:ring-brand/40"
      >
        {Object.entries(options).map(([k, label]) => <option key={k} value={k}>{label}</option>)}
      </select>
      <ChevronDown className="pointer-events-none absolute right-3 h-4 w-4 text-muted-foreground" aria-hidden />
    </label>
  );
}
