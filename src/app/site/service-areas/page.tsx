import Link from "next/link";
import { ArrowRight, MapPin } from "lucide-react";
import { Container, JsonLd } from "@/site/components/ui";
import { PageHero } from "@/site/components/page-hero";
import { CtaBanner } from "@/site/components/cta-banner";
import { cities, hubs } from "@/site/content";
import { breadcrumbSchema, itemListSchema, pageMeta } from "@/site/schema";

const hub = hubs["service-areas"];
export const metadata = pageMeta({ title: hub.metaTitle, description: hub.metaDesc, path: "/service-areas", image: hub.heroImg });

export default function ServiceAreasPage() {
  const crumbs = [{ name: "Home", path: "/" }, { name: "Service Areas", path: "/service-areas" }];
  return (
    <>
      <JsonLd data={[itemListSchema("Service areas", cities.map((c) => ({ name: c.city, path: `/service-areas/${c.slug}` }))), breadcrumbSchema(crumbs)]} />
      <PageHero kicker={hub.kicker} title={hub.title} sub={hub.lead} image={hub.heroImg} crumbs={crumbs} />
      <section className="py-14 sm:py-16">
        <Container>
          <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {cities.map((c) => (
              <li key={c.slug}>
                <Link href={`/service-areas/${c.slug}`} className="group flex items-center justify-between gap-3 rounded-2xl border border-site-line bg-white px-5 py-4 transition hover:-translate-y-0.5 hover:border-site-lime">
                  <span className="flex items-center gap-2.5 font-display text-lg font-extrabold text-site-ink"><MapPin className="size-5 text-site-green" aria-hidden /> {c.city}</span>
                  <ArrowRight className="size-4 text-site-green transition-transform group-hover:translate-x-1" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </Container>
      </section>
      <CtaBanner />
    </>
  );
}
