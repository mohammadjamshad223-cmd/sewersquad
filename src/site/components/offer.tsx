"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";
import { CheckCircle2, Gift, Loader2, UserRound, X } from "lucide-react";
import { PORTAL_LOGIN, company, telHref } from "@/site/config";
import { SmsConsent } from "./quote-form";

const OPEN_EVENT = "ss-offer-open";
const KEY = "ss-offer";
/** After someone closes the card, it doesn't pop up on its own again for this long. */
const SNOOZE_MS = 14 * 24 * 3600 * 1000;
const OFFER = company.firstServiceOffer;

const openOffer = () => window.dispatchEvent(new Event(OPEN_EVENT));

function remembered(): { state: "closed" | "claimed"; at: number } | null {
  try {
    const v = localStorage.getItem(KEY);
    return v ? (JSON.parse(v) as { state: "closed" | "claimed"; at: number }) : null;
  } catch {
    return null;
  }
}
function remember(state: "closed" | "claimed") {
  try {
    localStorage.setItem(KEY, JSON.stringify({ state, at: Date.now() }));
  } catch {
    /* storage blocked: the card may show again next visit */
  }
}

/** Slim bar above the header on every page: the new customer offer, plus call/text and the Client Portal on wider screens. */
export function OfferStrip() {
  return (
    <div className="bg-site-deep text-white">
      <div className="mx-auto flex max-w-[1280px] items-center justify-center gap-4 px-4 text-[13px] sm:px-6 sm:text-sm md:justify-between">
        <button type="button" onClick={openOffer} className="flex items-center gap-2 py-2 font-semibold">
          <Gift className="size-4 shrink-0 text-site-lime" aria-hidden />
          <span><span className="hidden sm:inline">New customers: </span>{OFFER}</span>
          <span className="whitespace-nowrap font-bold text-site-lime underline-offset-2 hover:underline">Claim it →</span>
        </button>
        <div className="hidden items-center gap-5 font-semibold md:flex">
          <span className="text-white/85">
            Call or text <a href={telHref} className="font-bold text-white hover:text-site-lime">{company.phoneDisplay}</a> · 24/7
          </span>
          <a href={PORTAL_LOGIN} className="inline-flex items-center gap-1.5 rounded-md border border-white/30 px-2.5 py-1 font-bold hover:border-site-lime hover:text-site-lime">
            <UserRound className="size-3.5" aria-hidden /> Client Portal
          </a>
        </div>
      </div>
    </div>
  );
}

/**
 * The offer card: opens from the strip, or by itself once a visitor has scrolled halfway down a page.
 * It never covers the page: a corner card on computers, a sheet above the call bar on phones.
 */
export function OfferCard() {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<"idle" | "sending" | "done" | "error">("idle");
  const [error, setError] = useState("");

  useEffect(() => {
    const show = () => setOpen(true);
    window.addEventListener(OPEN_EVENT, show);
    const path = window.location.pathname;
    const r = remembered();
    const quiet = path.startsWith("/contact") || path.startsWith("/lp/") || r?.state === "claimed" || (r?.state === "closed" && Date.now() - r.at < SNOOZE_MS);
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      if (max > 0 && window.scrollY / max >= 0.5) {
        setOpen(true);
        window.removeEventListener("scroll", onScroll);
      }
    };
    if (!quiet) window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener(OPEN_EVENT, show);
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function close() {
    setOpen(false);
    if (state !== "done") remember("closed");
  }

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    if (!form.checkValidity()) { form.reportValidity(); return; }
    const fd = new FormData(form);
    setState("sending");
    setError("");
    try {
      const res = await fetch("/api/site/lead", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: fd.get("name"), phone: fd.get("phone"), email: fd.get("email"), business: fd.get("business"),
          emailOptIn: fd.get("emailOptIn") === "on", smsService: fd.get("smsService") === "on", smsMarketing: fd.get("smsMarketing") === "on",
          offer: OFFER, website: fd.get("website"), location: "offer-card", page: window.location.pathname,
        }),
      });
      const j = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (!res.ok || !j.ok) throw new Error(j.error || "");
      window.dataLayer = window.dataLayer || [];
      window.dataLayer.push({ event: "generate_lead", form_location: "offer-card", service: OFFER });
      window.dataLayer.push({ event: "lead_form_success" });
      remember("claimed");
      setState("done");
    } catch (err) {
      setError(err instanceof Error ? err.message : "");
      setState("error");
    }
  }

  if (!open) return null;
  const input = "w-full rounded-lg border border-site-line bg-white px-3 py-2.5 text-[15px] text-site-ink outline-none placeholder:text-slate-400 focus:border-site-green focus:ring-2 focus:ring-site-lime/30";

  return (
    <section
      role="dialog"
      aria-labelledby={`${id}-t`}
      className="fixed inset-x-3 bottom-[84px] z-[55] max-h-[calc(100dvh-170px)] overflow-y-auto rounded-2xl border border-site-line bg-white text-site-text shadow-[0_24px_60px_-20px_rgba(0,29,63,0.55)] md:inset-x-auto md:bottom-6 md:left-6 md:max-h-[calc(100dvh-140px)] md:w-[380px] print:hidden"
    >
      <div className="relative bg-site-navy px-5 pb-4 pt-5 text-white">
        <button type="button" onClick={close} className="absolute right-3 top-3 rounded-md p-1.5 text-white/80 hover:bg-white/10 hover:text-white" aria-label="Close offer">
          <X className="size-4" aria-hidden />
        </button>
        <p className="text-xs font-bold uppercase tracking-[0.18em] text-site-lime">New customer offer</p>
        <h2 id={`${id}-t`} className="mt-1 pr-6 font-display text-2xl font-extrabold leading-tight">Get 25% off your first service</h2>
        <p className="mt-1.5 text-sm text-white/80">Sign up and we&apos;ll save your discount. Get service reminders by text or email so you never miss a pump-out.</p>
      </div>

      {state === "done" ? (
        <div className="px-5 py-6 text-center" role="status">
          <CheckCircle2 className="mx-auto size-11 text-site-green" aria-hidden />
          <p className="mt-2 font-display text-xl font-extrabold text-site-ink">You&apos;re in!</p>
          <p className="mt-1 text-sm">Your 25% off is saved. Our team will reach out to set up your first service. Need us now? Call <a href={telHref} className="font-bold text-site-navy underline">{company.phoneDisplay}</a>.</p>
          <button type="button" onClick={() => setOpen(false)} className="mt-4 rounded-lg bg-site-navy px-5 py-2.5 text-sm font-bold text-white">Done</button>
        </div>
      ) : (
        <form onSubmit={onSubmit} noValidate className="grid gap-3 px-5 py-4">
          <div className="grid grid-cols-2 gap-2.5">
            <label className="col-span-2 sm:col-span-1"><span className="sr-only">Name</span><input name="name" required maxLength={200} autoComplete="name" placeholder="Name *" className={input} /></label>
            <label className="col-span-2 sm:col-span-1"><span className="sr-only">Phone</span><input name="phone" type="tel" required minLength={7} maxLength={40} autoComplete="tel" placeholder="Phone *" className={input} /></label>
            <label className="col-span-2"><span className="sr-only">Email</span><input name="email" type="email" maxLength={200} autoComplete="email" placeholder="Email" className={input} /></label>
            <label className="col-span-2"><span className="sr-only">Business name</span><input name="business" maxLength={200} autoComplete="organization" placeholder="Business name" className={input} /></label>
          </div>
          <div className="hidden" aria-hidden>
            <label htmlFor={`${id}-w`}>Website</label>
            <input id={`${id}-w`} name="website" tabIndex={-1} autoComplete="off" />
          </div>
          <fieldset className="grid gap-2.5 text-[12.5px] leading-snug">
            <legend className="sr-only">Reminders and offers (optional)</legend>
            <label className="flex cursor-pointer items-start gap-3">
              <input type="checkbox" name="emailOptIn" className="mt-0.5 size-4 shrink-0 accent-site-green" />
              <span><strong className="text-site-ink">Email me</strong> service reminders and special offers from {company.name}. Unsubscribe anytime.</span>
            </label>
            <SmsConsent />
          </fieldset>
          <p className="text-[11.5px]">By signing up, you agree to our <Link href="/privacy-policy" className="underline">Privacy Policy</Link> and <Link href="/terms" className="underline">Terms</Link>.</p>
          {state === "error" && (
            <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm font-medium text-red-700">
              {error || "We couldn't save that."} Please call <a href={telHref} className="font-bold underline">{company.phoneDisplay}</a>.
            </p>
          )}
          <div className="sticky bottom-0 -mx-5 -mb-4 border-t border-site-line bg-white px-5 py-3">
            <button type="submit" disabled={state === "sending"} className="flex w-full items-center justify-center gap-2 rounded-xl bg-site-lime py-3 font-bold text-site-deep hover:bg-site-lime-hover disabled:opacity-60">
              {state === "sending" && <Loader2 className="size-4 animate-spin" aria-hidden />}
              {state === "sending" ? "Saving…" : "Claim my 25% off"}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
