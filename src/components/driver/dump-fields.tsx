"use client";

import * as React from "react";
import { Check, MapPin } from "lucide-react";
import { Field } from "@/components/ui/form";
import { Input, Select } from "@/components/ui/input";
import { cn } from "@/lib/utils";

export type DumpFacilityOption = { id: string; name: string; address: string; preset: boolean; accepts: string[]; rates: Record<string, string> };

const money = (n: number) => n.toLocaleString("en-US", { style: "currency", currency: "USD" });
const shortWaste = (w: string) => w.replace(/ trap waste$/i, "").replace(/ waste$/i, "");

/**
 * Where the load was dumped: tap the site, pick the waste type it takes, and the price per gallon
 * fills in from that site's rates (it can still be changed to match the ticket).
 */
export function DumpFields({ facilities, wasteTypes, gallons, large = false }: { facilities: DumpFacilityOption[]; wasteTypes: string[]; gallons: number; large?: boolean }) {
  const presets = facilities.filter((f) => f.preset);
  const others = facilities.filter((f) => !f.preset);
  const [facilityId, setFacilityId] = React.useState(presets.length === 1 ? presets[0]!.id : "");
  const facility = facilities.find((f) => f.id === facilityId);
  const allowed = facility && facility.accepts.length ? wasteTypes.filter((w) => facility.accepts.includes(w)) : wasteTypes;
  const [wasteType, setWasteType] = React.useState(wasteTypes[0] ?? "");
  const waste = allowed.includes(wasteType) ? wasteType : (allowed[0] ?? "");
  const presetRate = facility ? (facility.rates[waste] ?? facility.rates[""] ?? "") : "";
  const [rate, setRate] = React.useState(presetRate);
  React.useEffect(() => setRate(presetRate), [presetRate]);
  const fee = Number(rate) > 0 && gallons > 0 ? Number(rate) * gallons : null;
  const h = large ? "h-12" : undefined;

  return (
    <div className="space-y-3">
      <input type="hidden" name="facilityId" value={facilityId} />
      <div>
        <p className="mb-1.5 text-[14px] font-medium">Where did you dump? <span className="text-danger">*</span></p>
        <div className="grid gap-2 sm:grid-cols-3">
          {presets.map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={f.id === facilityId}
              onClick={() => setFacilityId(f.id)}
              className={cn("rounded-xl border bg-surface p-3 text-left transition", f.id === facilityId ? "border-brand ring-2 ring-brand/30" : "hover:border-brand/40")}
            >
              <span className="flex items-start justify-between gap-2">
                <span className="text-[14px] font-semibold leading-5">{f.name}</span>
                {f.id === facilityId && <Check className="h-4 w-4 shrink-0 text-brand" aria-hidden />}
              </span>
              <span className="mt-0.5 flex items-center gap-1 text-[12px] text-muted-foreground"><MapPin className="h-3 w-3" aria-hidden />{f.address}</span>
              <span className="mt-2 flex flex-wrap gap-1">
                {Object.entries(f.rates).filter(([k]) => k).map(([k, v]) => (
                  <span key={k} className="rounded bg-subtle px-1.5 py-0.5 text-[11px] tabular-nums">{shortWaste(k)} ${v}/gal</span>
                ))}
              </span>
            </button>
          ))}
        </div>
        {others.length > 0 && (
          <Select aria-label="Other disposal site" value={presets.some((p) => p.id === facilityId) ? "" : facilityId} onChange={(e) => setFacilityId(e.target.value)} className={cn("mt-2", h)}>
            <option value="">{presets.length ? "Other site…" : "Select…"}</option>
            {others.map((f) => <option key={f.id} value={f.id}>{f.name}</option>)}
          </Select>
        )}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Waste type" name="wasteType" required hint={facility?.preset && facility.accepts.length < wasteTypes.length ? `${facility.name} takes ${facility.accepts.map((w) => shortWaste(w).toLowerCase()).join(" & ")}` : undefined}>
          <Select value={waste} onChange={(e) => setWasteType(e.target.value)} className={h}>
            {allowed.map((w) => <option key={w}>{w}</option>)}
          </Select>
        </Field>
        <Field label="Price per gallon ($)" name="ratePerGallon" hint={presetRate ? "Filled in from this site. Change it if the ticket differs." : "Enter the price on the ticket."}>
          <Input inputMode="decimal" value={rate} onChange={(e) => setRate(e.target.value)} className={h} />
        </Field>
      </div>
      {fee !== null && (
        <p className="rounded-lg bg-subtle px-3 py-2 text-[14px]">
          Dump fee: <span className="tabular-nums">{gallons.toLocaleString()} gal × ${rate}</span> = <span className="font-semibold tabular-nums">{money(fee)}</span>
        </p>
      )}
    </div>
  );
}
