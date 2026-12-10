"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { saveFixedCostsAction } from "@/app/admin/_actions/settings";

type Row = { name: string; amount: string; day: string };

/** Edit recurring monthly bills (name, amount, day of month) and how early the dashboard reminds. */
export function FixedCostsForm({ bills, remindDaysBefore, disabled }: { bills: { name: string; amountCents: number; day: number }[]; remindDaysBefore: number; disabled?: boolean }) {
  const router = useRouter();
  const [rows, setRows] = React.useState<Row[]>(bills.map((b) => ({ name: b.name, amount: (b.amountCents / 100).toFixed(2), day: String(b.day) })));
  const [days, setDays] = React.useState(String(remindDaysBefore));
  const [pending, start] = React.useTransition();
  const set = (i: number, patch: Partial<Row>) => setRows((r) => r.map((x, j) => (j === i ? { ...x, ...patch } : x)));

  const save = () => {
    const parsed = rows.filter((r) => r.name.trim() || r.amount.trim()).map((r) => ({ name: r.name.trim(), amountCents: Math.round(Number(r.amount.replace(/[$,]/g, "")) * 100), day: Number(r.day) }));
    const bad = parsed.find((b) => !b.name || !Number.isFinite(b.amountCents) || b.amountCents < 0 || !Number.isInteger(b.day) || b.day < 1 || b.day > 31);
    if (bad) return toast.error("Each bill needs a name, an amount, and a day of the month from 1 to 31.");
    const n = Number(days);
    if (!Number.isInteger(n) || n < 0 || n > 14) return toast.error("Remind between 0 and 14 days before.");
    start(async () => {
      const r = await saveFixedCostsAction({ bills: parsed, remindDaysBefore: n });
      if (!r.ok) toast.error(r.error);
      else {
        toast.success("Monthly bills saved.");
        router.refresh();
      }
    });
  };

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <div className="hidden grid-cols-[minmax(0,1fr)_8rem_6rem_2.5rem] gap-2 text-[12px] font-medium text-muted-foreground sm:grid">
          <span>Bill</span>
          <span>Amount ($)</span>
          <span>Day of month</span>
          <span />
        </div>
        {rows.map((r, i) => (
          <div key={i} className="grid grid-cols-[minmax(0,1fr)_2.5rem] gap-2 rounded-lg border p-2 sm:grid-cols-[minmax(0,1fr)_8rem_6rem_2.5rem] sm:border-0 sm:p-0">
            <Input aria-label="Bill name" placeholder="e.g. Insurance" value={r.name} onChange={(e) => set(i, { name: e.target.value })} disabled={disabled} />
            <Button type="button" variant="ghost" size="icon" className="sm:order-last" aria-label={`Remove ${r.name || "bill"}`} onClick={() => setRows((x) => x.filter((_, j) => j !== i))} disabled={disabled}>
              <Trash2 />
            </Button>
            <Input aria-label="Amount in dollars" inputMode="decimal" placeholder="0.00" value={r.amount} onChange={(e) => set(i, { amount: e.target.value })} disabled={disabled} />
            <Input aria-label="Day of month" inputMode="numeric" placeholder="1–31" value={r.day} onChange={(e) => set(i, { day: e.target.value })} disabled={disabled} />
          </div>
        ))}
        {rows.length === 0 && <p className="text-[13px] text-muted-foreground">No monthly bills yet.</p>}
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button type="button" variant="secondary" size="sm" onClick={() => setRows((r) => [...r, { name: "", amount: "", day: "" }])} disabled={disabled || rows.length >= 20}>
          <Plus /> Add bill
        </Button>
        <label className="flex items-center gap-2 text-[13px]">
          Remind me
          <Input aria-label="Days before" inputMode="numeric" value={days} onChange={(e) => setDays(e.target.value)} className="h-9 w-14 text-center" disabled={disabled} />
          days before
        </label>
      </div>
      {!disabled && (
        <Button type="button" onClick={save} disabled={pending}>
          {pending ? "Saving…" : "Save monthly bills"}
        </Button>
      )}
    </div>
  );
}
