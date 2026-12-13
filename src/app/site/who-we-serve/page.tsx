import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Btn, CallBtn, TextBtn, Container, JsonLd, SectionHead } from "@/site/components/ui";
import { PageHero } from "@/site/components/page-hero";
import { CtaBanner } from "@/site/components/cta-banner";
import { whoWeServe, whoWeServeValues } from "@/site/content";
import { breadcrumbSchema, itemListSchema, pageMeta } from "@/site/schema";

export const metadata = pageMeta({
  title: "Industries We Serve in Houston | Sewer Squad",
  description: "Grease and grit trap service for Houston restaurants, hotels, schools, car washes, daycares and laundromats. Scheduled, documented, compliant.",
  path: "/who-we-serve",
});

export default function WhoWeServePage() {
  const crumbs = [{ name: "Home", path: "/" }, { name: "Who We Serve", path: "/who-we-serve" }];
  return (
    <>
      <JsonLd data={[itemListSchema("Industries we serve", whoWeServe.map((w) => ({ name: w.title, path: w.href }))), breadcrumbSchema(crumbs)]} />
      <PageHero
        kicker="Who We Serve"
        title="Grease Trap Service for Every Houston Facility"
        sub="Single restaurants, multi-site chains, hotels, schools and car washes. We set each site's schedule by how fast its trap fills."
        image="/industry-bg/restaurants.webp"
        crumbs={crumbs}
      />
      <section className="py-14 sm:py-16">
        <Container>
          <SectionHead title="Every type of commercial facility" sub="We service 13 industry types across the Greater Houston area. If your business produces grease, grit or wastewater, we can service it." />
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {whoWeServe.map((w) => (
              <Link key={w.id} href={w.href} className="group overflow-hidden rounded-3xl border border-site-line bg-white transition hover:-translate-y-1 hover:shadow-[0_24px_48px_-28px_rgba(0,29,63,0.5)]">
                <div className="relative aspect-[16/9]">
                  <Image src={w.image} alt="" fill sizes="(min-width: 1024px) 380px, 50vw" className="object-cover transition-transform duration-500 group-hover:scale-105" />
                </div>
                <div className="p-6">
                  <h3 className="font-display text-xl font-extrabold text-site-ink">{w.title}</h3>
                  <p className="mt-2 text-[15px] leading-relaxed text-site-text">{w.desc}</p>
                  <div className="mt-4 flex flex-wrap gap-1.5">
                    {w.services.map((s) => <span key={s} className="rounded-full bg-site-mint px-2.5 py-1 text-xs font-bold text-site-green">{s}</span>)}
                  </div>
                  <span className="mt-4 inline-flex items-center gap-1.5 text-sm font-bold text-site-green">Learn more <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden /></span>
                </div>
              </Link>
            ))}
          </div>
        </Container>
      </section>
      <section className="bg-site-navy py-14 text-white sm:py-16">
        <Container>
          <p className="text-xs font-extrabold uppercase tracking-[0.22em] text-site-lime">What every customer gets</p>
          <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {whoWeServeValues.map((d) => (
              <div key={d.title} className="rounded-2xl bg-white/5 p-6 ring-1 ring-white/10">
                <h3 className="font-display text-lg font-extrabold">{d.title}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-white/75">{d.desc}</p>
              </div>
            ))}
          </div>
        </Container>
      </section>
      <section className="py-14 sm:py-16">
        <Container className="flex flex-col items-start justify-between gap-6 rounded-3xl bg-site-mist p-8 md:flex-row md:items-center sm:p-10">
          <div>
            <h2 className="font-display text-3xl font-extrabold text-site-ink">Don&apos;t see your industry?</h2>
            <p className="mt-2 text-lg text-site-text">We service any commercial facility that produces grease, grit, or wastewater. Call us.</p>
          </div>
          <div className="flex flex-col gap-3 sm:flex-row">
            <Btn href="/contact" variant="navy">Contact Us</Btn>
            <CallBtn />
            <TextBtn />
          </div>
        </Container>
      </section>
      <CtaBanner />
    </>
  );
}
