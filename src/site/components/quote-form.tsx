"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { CheckCircle2, Loader2, Phone, Send } from "lucide-react";
import { cn } from "@/lib/utils";
import { company, telHref } from "@/site/config";

export const SMS_FINE_PRINT = "Message frequency varies. Msg & data rates may apply. Reply STOP to opt out, HELP for help. Consent is not a condition of purchase.";
const ATTRIBUTION_KEYS = ["gclid", "gbraid", "wbraid", "fbclid", "utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content"];

declare global {
  interface Window { dataLayer?: unknown[] }
}

/**
 * Quote request form. Posts to /api/site/lead, which creates a lead in the portal. On success it
 * pushes the same dataLayer events the previous site used, so Google Ads conversions keep counting.
 */
export function QuoteForm({ location, services, defaultService = "", submitLabel = "Get My Free Quote", dark }: { location: string; services: string[]; defaultService?: string; submitLabel?: string; dark?: boolean }) {
  const id = useId();
  const f = (k: string) => `${id}-${k}`;
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [error, setError] = useState("");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    if (!form.checkValidity()) { form.reportValidity(); return; }
    const fd = new FormData(form);
    const params = new URLSearchParams(window.location.search);
    const attribution: Record<string, string> = {};
    for (const k of ATTRIBUTION_KEYS) { const v = params.get(k); if (v) attribution[k] = v.slice(0, 300); }
    const service = String(fd.get("service") ?? "");
    setState("sending");
    setError("");
    try {
      const res = await fetch("/api/site/lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: fd.get("name"), phone: fd.get("phone"), business: fd.get("business"), zip: fd.get("zip"), service, message: fd.get("message"),
          smsService: fd.get("smsService") === "on", smsMarketing: fd.get("smsMarketing") === "on",
          website: fd.get("website"), location, page: window.location.pathname, attribution,
        }),
      });
      const j = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !j.ok) throw new Error(j.error || "");
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({ event: "generate_lead", form_location: location, service });
      window.dataLayer.push({ event: "lead_form_success" });
      setState("done");
    } catch (err) {
      setError(err instanceof Error ? err.message : "");
      setState("error");
    }
  }

  const input = cn(
    "w-full rounded-xl border px-4 py-3 text-[15px] outline-none transition focus:ring-2",
    dark ? "border-white/20 bg-white/10 text-white placeholder:text-white/50 focus:border-site-lime focus:ring-site-lime/30" : "border-site-line bg-white text-site-ink placeholder:text-slate-400 focus:border-site-green focus:ring-site-lime/30",
  );
  const label = cn("mb-1.5 block text-xs font-bold uppercase tracking-wider", dark ? "text-white/80" : "text-site-ink");
  const small = dark ? "text-white/70" : "text-site-text";

  if (state === "done") {
    return (
      <div className={cn("rounded-2xl p-8 text-center", dark ? "bg-white/10 text-white" : "bg-site-mint text-site-ink")} role="status">
        <CheckCircle2 className="mx-auto size-12 text-site-green" aria-hidden />
        <h3 className="mt-3 font-display text-2xl font-extrabold">Request received!</h3>
        <p className={cn("mt-2", small)}>Thanks. Our team will call you shortly. Need us right now? Call <a href={telHref} className="font-bold underline">{company.phoneDisplay}</a>, open 24/7.</p>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4" aria-describedby={state === "error" ? f("err") : undefined}>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor={f("name")} className={label}>Name *</label>
          <input id={f("name")} name="name" required autoComplete="name" maxLength={200} placeholder="Your name" className={input} />
        </div>
        <div>
          <label htmlFor={f("phone")} className={label}>Phone *</label>
          <input id={f("phone")} name="phone" type="tel" required autoComplete="tel" maxLength={40} pattern="[0-9()+.\- xX]{7,}" placeholder="(346) 555-0123" className={input} />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-[1fr_120px]">
        <div>
          <label htmlFor={f("business")} className={label}>Business name</label>
          <input id={f("business")} name="business" autoComplete="organization" maxLength={200} placeholder="Business name" className={input} />
        </div>
        <div>
          <label htmlFor={f("zip")} className={label}>ZIP</label>
          <input id={f("zip")} name="zip" inputMode="numeric" autoComplete="postal-code" maxLength={10} placeholder="77057" className={input} />
        </div>
      </div>
      <div>
        <div>
          <label htmlFor={f("service")} className={label}>Service needed *</label>
          <select id={f("service")} name="service" required defaultValue={services.includes(defaultService) ? defaultService : ""} className={input}>
            <option value="" disabled>Select a service</option>
            {services.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </div>
      </div>
      <div>
        <label htmlFor={f("message")} className={label}>Message</label>
        <textarea id={f("message")} name="message" rows={3} maxLength={5000} placeholder="Trap size, address, how soon you need us…" className={input} />
      </div>
      {/* Honeypot: hidden from people, filled in by bots. */}
      <div aria-hidden className="absolute -left-[9999px] h-0 overflow-hidden">
        <label htmlFor={f("website")}>Website</label>
        <input id={f("website")} name="website" tabIndex={-1} autoComplete="off" />
      </div>
      <fieldset className={cn("grid gap-3 border-t pt-4 text-sm leading-relaxed", dark ? "border-white/15" : "border-site-line", small)}>
        <legend className="sr-only">Text message consent (optional)</legend>
        <SmsConsent dark={dark} />
        <p className="text-xs">
          By submitting this form, you agree to our <Link href="/privacy-policy" className="underline underline-offset-2">Privacy Policy</Link> and <Link href="/terms" className="underline underline-offset-2">Terms & Conditions</Link>.
        </p>
      </fieldset>
      {state === "error" && (
        <p id={f("err")} role="alert" className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {error || "We couldn't send your request."} Please call us at <a href={telHref} className="font-bold underline">{company.phoneDisplay}</a>.
        </p>
      )}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <button type="submit" disabled={state === "sending"} className="inline-flex items-center justify-center gap-2 rounded-xl bg-site-lime px-6 py-3.5 font-bold text-site-deep transition-colors hover:bg-site-lime-hover disabled:opacity-60">
          {state === "sending" ? <Loader2 className="size-4 animate-spin" aria-hidden /> : <Send className="size-4" aria-hidden />}
          {state === "sending" ? "Sending…" : submitLabel}
        </button>
        <a href={telHref} className={cn("inline-flex items-center justify-center gap-2 text-sm font-bold", dark ? "text-white" : "text-site-navy")}>
          <Phone className="size-4" aria-hidden /> Or call {company.phoneDisplay}
        </a>
      </div>
    </form>
  );
}

/** The text-message consent checkboxes (field names smsService and smsMarketing), shared by every website form. */
export function SmsConsent({ dark }: { dark?: boolean }) {
  return (
    <>
      <label className="flex cursor-pointer items-start gap-3">
        <input type="checkbox" name="smsService" className="mt-1 size-4 shrink-0 accent-site-green" />
        <span><strong className={dark ? "text-white" : "text-site-ink"}>I agree to receive service-related text messages</strong> from {company.name} at the phone number provided, such as quote follow-ups, appointment reminders and service updates. {SMS_FINE_PRINT}</span>
      </label>
      <label className="flex cursor-pointer items-start gap-3">
        <input type="checkbox" name="smsMarketing" className="mt-1 size-4 shrink-0 accent-site-green" />
        <span><strong className={dark ? "text-white" : "text-site-ink"}>I agree to receive marketing text messages</strong> from {company.name} at the phone number provided, such as special offers and promotions. {SMS_FINE_PRINT}</span>
      </label>
    </>
  );
}
