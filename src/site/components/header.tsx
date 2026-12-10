"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowRight, ChevronDown, Menu, MessageSquareText, Phone, UserRound, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { PORTAL_LOGIN, company, smsHref, telHref } from "@/site/config";

export type NavGroup = { label: string; href: string; all: string; wide?: boolean; items: { label: string; href: string }[] };

export function SiteHeader({ nav }: { nav: NavGroup[] }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => { document.body.style.overflow = ""; };
  }, [open]);

  return (
    <header className="sticky top-0 z-50 border-b border-site-line bg-white text-site-ink shadow-[0_8px_24px_-16px_rgba(0,29,63,0.45)]">
      <div className="mx-auto flex h-[68px] max-w-[1280px] items-center gap-3 px-4 sm:h-[76px] sm:px-6">
        <Link href="/" className="shrink-0" aria-label={`${company.name} home`}>
          <Image src="/site/logo.webp" alt={company.name} width={588} height={180} priority className="h-10 w-auto sm:h-12" />
        </Link>

        <nav aria-label="Main" className="ml-auto hidden items-center xl:flex">
          {nav.map((g) => (
            <div key={g.label} className="group relative">
              <Link
                href={g.href}
                className="flex items-center gap-1 rounded-lg whitespace-nowrap px-2.5 py-2 text-[15px] font-semibold text-site-ink transition-colors hover:text-site-green group-focus-within:text-site-green"
              >
                {g.label}
                <ChevronDown className="size-4 transition-transform group-hover:rotate-180" aria-hidden />
              </Link>
              <div className="invisible absolute left-1/2 top-full z-50 -translate-x-1/2 pt-2 opacity-0 transition-all duration-150 group-hover:visible group-hover:opacity-100 group-focus-within:visible group-focus-within:opacity-100">
                <div className={cn("rounded-2xl border border-site-line bg-white p-2 text-site-ink shadow-[0_24px_48px_-16px_rgba(0,29,63,0.35)]", g.wide ? "grid w-[560px] grid-cols-3 gap-0.5" : "w-[300px]")}>
                  {g.items.map((it) => (
                    <Link key={it.href} href={it.href} className="block rounded-lg px-3 py-2 text-sm font-medium text-site-text hover:bg-site-mint hover:text-site-green">
                      {it.label}
                    </Link>
                  ))}
                  <Link href={g.href} className={cn("mt-1 flex items-center gap-1.5 rounded-lg border-t border-site-line px-3 pb-1.5 pt-2.5 text-sm font-bold text-site-green hover:text-site-navy", g.wide && "col-span-3")}>
                    {g.all} <ArrowRight className="size-3.5" aria-hidden />
                  </Link>
                </div>
              </div>
            </div>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2 xl:ml-4">
          <a href={telHref} className="hidden items-center gap-2 rounded-lg bg-site-navy px-3.5 py-2 text-sm whitespace-nowrap font-bold text-white hover:bg-site-deep md:inline-flex" aria-label={`Call now ${company.phoneDisplay}`}>
            <Phone className="size-4 text-site-lime" aria-hidden /> <span className="xl:hidden">Call Now</span><span className="hidden xl:inline">{company.phoneDisplay}</span>
          </a>
          <a href={smsHref} className="hidden items-center gap-2 whitespace-nowrap rounded-lg bg-site-navy px-3.5 py-2 text-sm font-bold text-white hover:bg-site-deep md:inline-flex" aria-label={`Text us at ${company.phoneDisplay}`}>
            <MessageSquareText className="size-4 text-site-lime" aria-hidden /> <span className="xl:hidden">Text Now</span><span className="hidden xl:inline">Text</span>
          </a>
          <Link href="/contact" className="hidden items-center gap-2 rounded-lg bg-site-lime px-4 py-2 text-sm whitespace-nowrap font-bold text-site-deep hover:bg-site-lime-hover md:inline-flex">
            Request Service <ArrowRight className="size-4" aria-hidden />
          </Link>
          <a href={telHref} className="grid size-11 place-items-center rounded-lg bg-site-lime text-site-deep md:hidden" aria-label={`Call ${company.phoneDisplay}`}>
            <Phone className="size-5" aria-hidden />
          </a>
          <a href={smsHref} className="grid size-11 place-items-center rounded-lg bg-site-lime text-site-deep md:hidden" aria-label={`Text us at ${company.phoneDisplay}`}>
            <MessageSquareText className="size-5" aria-hidden />
          </a>
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            className="grid size-11 place-items-center rounded-lg border border-site-line bg-site-mist text-site-navy xl:hidden"
            aria-expanded={open}
            aria-controls="site-mobile-nav"
            aria-label={open ? "Close menu" : "Open menu"}
          >
            {open ? <X className="size-5" aria-hidden /> : <Menu className="size-5" aria-hidden />}
          </button>
        </div>
      </div>

      {open && (
        <div id="site-mobile-nav" className="absolute inset-x-0 top-full h-[calc(100dvh-69px)] overflow-y-auto bg-site-deep px-4 pb-28 pt-2 text-white sm:h-[calc(100dvh-77px)] xl:hidden">
          {nav.map((g) => (
            <details key={g.label} className="group border-b border-white/10">
              <summary className="flex cursor-pointer list-none items-center justify-between py-4 text-lg font-bold [&::-webkit-details-marker]:hidden">
                {g.label}
                <ChevronDown className="size-5 transition-transform group-open:rotate-180" aria-hidden />
              </summary>
              <div className="grid gap-1 pb-4 sm:grid-cols-2">
                <Link href={g.href} className="rounded-lg px-3 py-2 font-bold text-site-lime">{g.all}</Link>
                {g.items.map((it) => (
                  <Link key={it.href} href={it.href} className="rounded-lg px-3 py-2 text-white/85 hover:bg-white/5">{it.label}</Link>
                ))}
              </div>
            </details>
          ))}
          <div className="mt-6 grid gap-3">
            <Link href="/contact" className="flex items-center justify-center gap-2 rounded-xl bg-site-lime py-3.5 font-bold text-site-deep">Request Service <ArrowRight className="size-4" aria-hidden /></Link>
            <a href={telHref} className="flex items-center justify-center gap-2 rounded-xl border border-white/30 py-3.5 font-bold"><Phone className="size-4" aria-hidden /> Call {company.phoneDisplay}</a>
            <a href={smsHref} className="flex items-center justify-center gap-2 rounded-xl border border-white/30 py-3.5 font-bold"><MessageSquareText className="size-4" aria-hidden /> Text {company.phoneDisplay}</a>
            <a href={PORTAL_LOGIN} className="flex items-center justify-center gap-2 rounded-xl border border-white/30 py-3.5 font-bold"><UserRound className="size-4" aria-hidden /> Client Portal</a>
          </div>
        </div>
      )}
    </header>
  );
}
