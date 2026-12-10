import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { CheckList, Container, JsonLd, SectionHead } from "@/site/components/ui";
import { PageHero } from "@/site/components/page-hero";
import { CtaBanner } from "@/site/components/cta-banner";
import { services, servicesOverview } from "@/site/content";
import { breadcrumbSchema, itemListSchema, pageMeta } from "@/site/schema";

export const metadata = pageMeta({
  title: "Grease, Grit & Lint Trap Services Houston | Sewer Squad",
  description: "Grease trap, grit trap, lint trap, septic and hydro jetting services for Houston businesses. Licensed disposal, full documentation, 24/7 emergency response.",
  path: "/services",
});

export default function ServicesPage() {
  const crumbs = [{ name: "Home", path: "/" }, { name: "Services", path: "/services" }];
  const featured = new Set(servicesOverview.map((s) => s.slug));
  return (
    <>
      <JsonLd data={[itemListSchema("Sewer Squad services", services.map((s) => ({ name: s.title, path: `/services/${s.slug}` }))), breadcrumbSchema(crumbs)]} />
      <PageHero
        kicker="Our Services"
        title="Grease Trap, Grit Trap & Septic Services in Houston"
        sub="One-time clean, emergency response, or a full maintenance plan — we cover every FOG and drainage need for commercial kitchens."
        image="/jobs/team-and-fleet.webp"
        crumbs={crumbs}
      />
      <section className="py-14 sm:py-16">
        <Container className="grid gap-6">
          {servicesOverview.map((s, i) => (
            <article key={s.id} className="grid overflow-hidden rounded-3xl border border-site-line bg-white md:grid-cols-[380px_1fr]">
              <div className="relative aspect-[16/10] md:aspect-auto">
                <Image src={s.img} alt={s.title} fill sizes="(min-width: 768px) 380px, 100vw" className="object-cover" />
                <span className="absolute left-4 top-4 rounded-full bg-site-navy/90 px-3 py-1 font-display text-sm font-extrabold text-site-lime">{String(i + 1).padStart(2, "0")}</span>
              </div>
              <div className="p-6 sm:p-8">
                <p className="text-xs font-bold uppercase tracking-wider text-site-green">{s.meta}</p>
                <h2 className="mt-1.5 font-display text-2xl font-extrabold text-site-ink">{s.title}</h2>
                <p className="mt-2 leading-relaxed text-site-text">{s.description}</p>
                <CheckList items={s.bullets} className="mt-4 sm:grid-cols-2" />
                <Link href={`/services/${s.slug}`} className="mt-5 inline-flex items-center gap-1.5 font-bold text-site-green hover:text-site-navy">
                  Learn more <span className="sr-only">about {s.title}</span> <ArrowRight className="size-4" aria-hidden />
                </Link>
              </div>
            </article>
          ))}
        </Container>
      </section>
      <section className="bg-site-mist py-14 sm:py-16">
        <Container>
          <SectionHead kicker="More services" title="Everything else we handle" />
          <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {services.filter((s) => !featured.has(s.slug)).map((s) => (
              <Link key={s.slug} href={`/services/${s.slug}`} className="group flex items-center justify-between gap-3 rounded-2xl bg-white px-5 py-4 font-display text-lg font-extrabold text-site-ink shadow-sm hover:text-site-green">
                {s.title}
                <ArrowRight className="size-4 shrink-0 text-site-green transition-transform group-hover:translate-x-1" aria-hidden />
              </Link>
            ))}
          </div>
        </Container>
      </section>
      <CtaBanner title="Ready to schedule service?" />
    </>
  );
}
