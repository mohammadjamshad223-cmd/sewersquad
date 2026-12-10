import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, MapPin } from "lucide-react";
import { Container, JsonLd, Kicker } from "@/site/components/ui";
import { PageHero } from "@/site/components/page-hero";
import { SideQuote } from "@/site/components/side-quote";
import { CtaBanner } from "@/site/components/cta-banner";
import { cities, findCity, resources, services } from "@/site/content";
import { breadcrumbSchema, pageMeta, serviceSchema } from "@/site/schema";

// Unknown slugs fall through to notFound(), which renders the website 404 page.
export const dynamicParams = true;
export const generateStaticParams = () => cities.map((s) => ({ slug: s.slug }));

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const s = findCity((await params).slug);
  if (!s) return {};
  return pageMeta({ title: s.metaTitle, description: s.metaDesc, path: `/service-areas/${s.slug}`, image: s.heroImg });
}

export default async function CityPage({ params }: { params: Promise<{ slug: string }> }) {
  const s = findCity((await params).slug);
  if (!s) notFound();
  const path = `/service-areas/${s.slug}`;
  const crumbs = [{ name: "Home", path: "/" }, { name: "Service Areas", path: "/service-areas" }, { name: s.city, path }];
  const i = cities.findIndex((c) => c.slug === s.slug);
  const nearby = [...cities.slice(Math.max(0, i - 3), i), ...cities.slice(i + 1, i + 4)].slice(0, 5);

  return (
    <>
      <JsonLd data={[serviceSchema({ name: `Grease Trap & Septic Services in ${s.city}, TX`, description: s.metaDesc, url: path, serviceType: "Grease trap cleaning", city: s.city }), breadcrumbSchema(crumbs)]} />
      <PageHero kicker="Service Area" title={s.h1} sub={s.intro} image={s.heroImg} imageAlt={`Sewer Squad service truck working in ${s.city}, Texas`} crumbs={crumbs} />

      <section className="py-14 sm:py-16">
        <Container className="grid gap-12 lg:grid-cols-[1fr_400px]">
          <div className="grid gap-12">
            <div>
              <Kicker>What we do here</Kicker>
              <h2 className="mt-2 font-display text-2xl font-extrabold text-site-ink sm:text-3xl">Services available in {s.city}</h2>
              <ul className="mt-6 grid gap-2.5 sm:grid-cols-2">
                {services.map((sv) => (
                  <li key={sv.slug}>
                    <Link href={`/services/${sv.slug}`} className="group flex items-center justify-between gap-3 rounded-xl border border-site-line bg-white px-4 py-3.5 font-semibold text-site-ink hover:border-site-lime hover:text-site-green">
                      {sv.title}
                      <ArrowRight className="size-4 shrink-0 text-site-green transition-transform group-hover:translate-x-1" aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>

            {s.cityPage && (
              <Link href={s.cityPage.to} className="group flex items-center justify-between gap-6 rounded-2xl bg-site-navy p-6 text-white">
                <span>
                  <span className="block text-xs font-extrabold uppercase tracking-[0.2em] text-site-lime">{s.city} guide</span>
                  <span className="mt-1 block font-display text-xl font-extrabold">{s.cityPage.title}</span>
                  <span className="mt-1 block text-white/75">{s.cityPage.desc}</span>
                </span>
                <ArrowRight className="size-5 shrink-0 text-site-lime transition-transform group-hover:translate-x-1" aria-hidden />
              </Link>
            )}

            <div>
              <Kicker>Coverage</Kicker>
              <h2 className="mt-2 font-display text-2xl font-extrabold text-site-ink sm:text-3xl">{s.city} and surrounding areas</h2>
              <p className="mt-3 flex items-start gap-2 text-site-text"><MapPin className="mt-0.5 size-5 shrink-0 text-site-green" aria-hidden /> Trucks dispatch from Houston 24/7 for scheduled service and emergencies in {s.city} and nearby communities.</p>
              {nearby.length > 0 && (
                <>
                  <h3 className="mb-3 mt-6 text-sm font-extrabold uppercase tracking-wider text-site-ink">We also serve</h3>
                  <div className="flex flex-wrap gap-2">
                    {nearby.map((c) => (
                      <Link key={c.slug} href={`/service-areas/${c.slug}`} className="rounded-full border border-site-line px-4 py-2 text-sm font-semibold text-site-text hover:border-site-lime hover:text-site-green">{c.city}</Link>
                    ))}
                  </div>
                </>
              )}
            </div>

            <div>
              <Kicker>Guides</Kicker>
              <h2 className="mt-2 font-display text-2xl font-extrabold text-site-ink sm:text-3xl">Before you book</h2>
              <div className="mt-6 grid gap-3 md:grid-cols-3">
                {resources.slice(0, 3).map((r) => (
                  <Link key={r.slug} href={`/resources/${r.slug}`} className="group flex flex-col justify-between gap-5 rounded-2xl bg-site-mist p-5 hover:bg-site-mint">
                    <span className="font-bold leading-snug text-site-ink">{r.name}</span>
                    <ArrowRight className="size-4 text-site-green transition-transform group-hover:translate-x-1" aria-hidden />
                  </Link>
                ))}
              </div>
            </div>
          </div>
          <SideQuote location={`area:${s.slug}`} />
        </Container>
      </section>
      <CtaBanner title={`Serving ${s.city} 24/7 — call for a free quote today.`} />
    </>
  );
}
