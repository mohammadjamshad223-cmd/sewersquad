import Link from "next/link";
import { ArrowRight, BellRing, CalendarClock, CheckCircle2, CreditCard, FileCheck2, FolderLock, Smartphone, UserRound } from "lucide-react";
import { PORTAL_LOGIN } from "@/site/config";
import { Btn, Container, Kicker } from "./ui";

/** What the customer portal does. Every item here is a real portal feature. */
export const portalFeatures = [
  { icon: FileCheck2, title: "Manifests saved automatically", desc: "Every pump-out's waste manifest is saved to your account as soon as the job is done. No more digging through folders or email." },
  { icon: FolderLock, title: "Always inspection-ready", desc: "When the inspector shows up, pull up your manifests, service history and documents on your phone in seconds." },
  { icon: CalendarClock, title: "Service history & upcoming visits", desc: "See every past service and what's scheduled next, for every location you manage." },
  { icon: CreditCard, title: "Invoices & online payment", desc: "View invoices and pay online anytime. Your billing history is all in one place." },
  { icon: BellRing, title: "Reminders by email or text", desc: "Get service and invoice reminders the way you prefer, so a pump-out or payment never slips." },
  { icon: Smartphone, title: "Request service in a few taps", desc: "Ask for a pump-out or an emergency visit right from the portal. It works on any phone or computer, with no app to install." },
] as const;

function MockPortal() {
  const rows = [
    { d: "Mar 04", s: "Grease trap pump-out", g: "1,000 gal" },
    { d: "Dec 02", s: "Grease trap pump-out", g: "1,000 gal" },
    { d: "Sep 05", s: "Grease trap pump-out", g: "1,000 gal" },
  ];
  return (
    <div className="relative mx-auto w-full max-w-md" aria-hidden>
      <div className="absolute -inset-4 -z-10 rotate-2 rounded-[2rem] bg-site-lime/30" />
      <div className="overflow-hidden rounded-3xl border border-site-line bg-white shadow-[0_30px_60px_-30px_rgba(0,29,63,0.55)]">
        <div className="flex items-center justify-between bg-site-navy px-5 py-3.5 text-white">
          <p className="font-display text-base font-extrabold">Manifests</p>
          <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[11px] font-bold">Example view</span>
        </div>
        <div className="space-y-2.5 p-4">
          <div className="flex items-center gap-2 rounded-xl bg-site-mint px-3 py-2 text-[13px] font-bold text-site-green">
            <CheckCircle2 className="size-4" /> All manifests on file · Inspection-ready
          </div>
          {rows.map((r) => (
            <div key={r.d} className="flex items-center gap-3 rounded-xl border border-site-line px-3 py-2.5">
              <div className="grid size-10 shrink-0 place-items-center rounded-lg bg-site-mist text-site-navy"><FileCheck2 className="size-5" /></div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-bold text-site-ink">{r.s}</p>
                <p className="text-xs text-site-text">{r.d} · {r.g} · PDF saved</p>
              </div>
              <span className="rounded-md bg-site-navy px-2 py-1 text-[11px] font-bold text-white">View</span>
            </div>
          ))}
          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <div className="rounded-xl bg-site-mist p-3"><p className="text-[11px] font-bold uppercase tracking-wider text-site-text">Next service</p><p className="mt-0.5 text-sm font-extrabold text-site-ink">In 3 weeks</p></div>
            <div className="rounded-xl bg-site-mist p-3"><p className="text-[11px] font-bold uppercase tracking-wider text-site-text">Balance</p><p className="mt-0.5 text-sm font-extrabold text-site-ink">Paid up ✓</p></div>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Large section: used on the home page and the client portal page. */
export function PortalShowcase({ heading = "h2", link = true }: { heading?: "h1" | "h2"; link?: boolean }) {
  const H = heading;
  return (
    <section className="overflow-hidden bg-site-mist py-16 sm:py-20">
      <Container className="grid items-center gap-12 lg:grid-cols-[1.1fr_1fr]">
        <div>
          <Kicker>Free with every service</Kicker>
          <H className="mt-2 font-display text-3xl font-extrabold tracking-tight text-site-ink sm:text-4xl">Your paperwork, handled. <span className="text-[#5DA328]">Always inspection-ready.</span></H>
          <p className="mt-4 max-w-xl text-lg leading-relaxed text-site-text">Every Sewer Squad customer gets an easy-to-use client portal. Your waste manifests are saved automatically after every pump-out, so you&apos;re never scrambling when the inspector walks in.</p>
          <div className="mt-8 grid gap-4 sm:grid-cols-2">
            {portalFeatures.map((f) => (
              <div key={f.title} className="flex gap-3">
                <div className="grid size-10 shrink-0 place-items-center rounded-xl bg-white text-site-green shadow-sm ring-1 ring-site-line"><f.icon className="size-5" aria-hidden /></div>
                <div>
                  <h3 className="font-display text-[17px] font-extrabold text-site-ink">{f.title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-site-text">{f.desc}</p>
                </div>
              </div>
            ))}
          </div>
          <div className="mt-8 flex flex-col gap-3 sm:flex-row">
            {link && <Btn href="/client-portal" variant="navy">See how the portal works <ArrowRight className="size-4" aria-hidden /></Btn>}
            <Btn href={PORTAL_LOGIN} variant="outline"><UserRound className="size-4" aria-hidden /> Client Portal login</Btn>
          </div>
        </div>
        <MockPortal />
      </Container>
    </section>
  );
}

/** Compact band for service and industry pages. */
export function PortalBand() {
  return (
    <section className="py-10">
      <Container>
        <div className="flex flex-col items-start gap-5 rounded-3xl border border-site-line bg-gradient-to-r from-site-mint to-white p-6 sm:p-8 md:flex-row md:items-center">
          <div className="grid size-14 shrink-0 place-items-center rounded-2xl bg-site-navy text-site-lime"><FileCheck2 className="size-7" aria-hidden /></div>
          <div className="flex-1">
            <p className="font-display text-xl font-extrabold text-site-ink sm:text-2xl">Every service includes your free client portal</p>
            <p className="mt-1 text-[15px] leading-relaxed text-site-text">Manifests are saved automatically after each pump-out, so you&apos;re always ready for an inspection. You can also see your service history, invoices and reminders in one place.</p>
          </div>
          <Link href="/client-portal" className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-site-navy px-5 py-3 text-[15px] font-bold text-white hover:bg-site-deep">
            How it works <ArrowRight className="size-4" aria-hidden />
          </Link>
        </div>
      </Container>
    </section>
  );
}
