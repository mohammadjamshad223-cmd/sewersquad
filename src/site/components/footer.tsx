import Link from "next/link";
import Image from "next/image";
import { Clock, Mail, MapPin, MessageSquareText, Phone, Star, UserRound } from "lucide-react";
import { PORTAL_LOGIN, addressLine, company, directionsUrl, smsHref, telHref } from "@/site/config";
import { cities, industries, resources, services, socials } from "@/site/content";

export function SiteFooter() {
  const year = new Date().getFullYear();
  const col = "text-sm text-white/70 hover:text-site-lime";
  return (
    <footer className="bg-site-deep text-white">
      <div className="mx-auto grid max-w-[1280px] gap-10 px-4 py-14 sm:px-6 md:grid-cols-2 lg:grid-cols-[1.3fr_1fr_1fr_1fr]">
        <div>
          <span className="inline-flex rounded-xl bg-white px-4 py-2.5 shadow-[0_10px_28px_-14px_rgba(0,0,0,0.6)]">
            <Image src="/site/logo.webp" alt={company.name} width={588} height={180} className="h-12 w-auto" />
          </span>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-white/70">
            Sewer Squad pumps and cleans grease traps, grit traps, lint traps and septic tanks for commercial kitchens, facilities and homeowners across Greater Houston.
          </p>
          <p className="mt-2 max-w-sm text-sm leading-relaxed text-white/70">For emergency overflow, grease backup, or pre-inspection needs, call or text us directly for the fastest response.</p>
          <ul className="mt-5 grid gap-2.5 text-sm text-white/80">
            <li><a href={telHref} className="inline-flex items-center gap-2 hover:text-site-lime"><Phone className="size-4 text-site-lime" aria-hidden /> Call {company.phoneDisplay}</a></li>
            <li><a href={smsHref} className="inline-flex items-center gap-2 hover:text-site-lime"><MessageSquareText className="size-4 text-site-lime" aria-hidden /> Text {company.phoneDisplay}</a></li>
            <li><a href={`mailto:${company.email}`} className="inline-flex items-center gap-2 hover:text-site-lime"><Mail className="size-4 text-site-lime" aria-hidden /> {company.email}</a></li>
            <li><a href={directionsUrl} target="_blank" rel="noopener" className="inline-flex items-start gap-2 hover:text-site-lime"><MapPin className="mt-0.5 size-4 shrink-0 text-site-lime" aria-hidden /> {addressLine}</a></li>
            <li className="inline-flex items-center gap-2"><Clock className="size-4 text-site-lime" aria-hidden /> Open 24 hours, 7 days a week</li>
          </ul>
          <div className="mt-5 flex flex-wrap gap-2">
            <a href={PORTAL_LOGIN} className="inline-flex items-center gap-2 rounded-lg border border-white/30 px-3 py-2 text-sm font-semibold hover:bg-white/10"><UserRound className="size-4" aria-hidden /> Client Portal</a>
            <a href={company.reviewUrl} target="_blank" rel="noopener" className="inline-flex items-center gap-2 rounded-lg border border-white/30 px-3 py-2 text-sm font-semibold hover:bg-white/10"><Star className="size-4 text-site-lime" aria-hidden /> Leave a review</a>
          </div>
        </div>
        <div>
          <h2 className="mb-3 font-display text-sm font-extrabold uppercase tracking-widest text-site-lime">Services</h2>
          <ul className="grid gap-2">{services.map((s) => <li key={s.slug}><Link href={`/services/${s.slug}`} className={col}>{s.title}</Link></li>)}</ul>
        </div>
        <div>
          <h2 className="mb-3 font-display text-sm font-extrabold uppercase tracking-widest text-site-lime">Industries</h2>
          <ul className="grid gap-2">{industries.map((s) => <li key={s.slug}><Link href={`/industries/${s.slug}`} className={col}>{s.name}</Link></li>)}</ul>
          <h2 className="mb-3 mt-7 font-display text-sm font-extrabold uppercase tracking-widest text-site-lime">Guides</h2>
          <ul className="grid gap-2">{resources.map((s) => <li key={s.slug}><Link href={`/resources/${s.slug}`} className={col}>{s.name}</Link></li>)}</ul>
        </div>
        <div>
          <h2 className="mb-3 font-display text-sm font-extrabold uppercase tracking-widest text-site-lime">Service Areas</h2>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-2">{cities.map((c) => <li key={c.slug}><Link href={`/service-areas/${c.slug}`} className={col}>{c.city}</Link></li>)}</ul>
        </div>
      </div>
      <div className="border-t border-white/10">
        <div className="mx-auto flex max-w-[1280px] flex-col gap-3 px-4 py-6 text-xs text-white/60 sm:px-6 md:flex-row md:items-center md:justify-between">
          <p>© {year} {company.name} · Licensed & Permitted: TCEQ #{company.permits.tceq} · City of Houston transporter #{company.permits.houstonTransporter}</p>
          <div className="flex flex-wrap items-center gap-4">
            {socials.map((s) => <a key={s.label} href={s.url} target="_blank" rel="noopener" className="hover:text-site-lime">{s.label}</a>)}
            <Link href="/privacy-policy" className="hover:text-site-lime">Privacy</Link>
            <Link href="/terms" className="hover:text-site-lime">Terms</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
