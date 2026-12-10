import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Container, JsonLd } from "@/site/components/ui";
import { PageHero } from "@/site/components/page-hero";
import { CtaBanner } from "@/site/components/cta-banner";
import { hubs, resources } from "@/site/content";
import { publishedSitePages } from "@/server/services/site-pages";
import { breadcrumbSchema, itemListSchema, pageMeta } from "@/site/schema";

const hub = hubs.resources;
export const metadata = pageMeta({ title: hub.metaTitle, description: hub.metaDesc, path: "/resources", image: hub.heroImg });

export const revalidate = 3600;

export default async function ResourcesPage() {
  const added = (await publishedSitePages()).map((p) => ({ slug: p.slug, name: p.title, metaDesc: p.metaDescription, heroImg: p.heroImage }));
  const all = [...added, ...resources];
  const crumbs = [{ name: "Home", path: "/" }, { name: "Resources", path: "/resources" }];
  return (
    <>
      <JsonLd data={[itemListSchema("Grease trap guides", all.map((r) => ({ name: r.name, path: `/resources/${r.slug}` }))), breadcrumbSchema(crumbs)]} />
      <PageHero kicker={hub.kicker} title={hub.title} sub={hub.lead} image={hub.heroImg} crumbs={crumbs} actions={false} />
      <section className="py-14 sm:py-16">
        <Container>
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {all.map((r) => (
              <Link key={r.slug} href={`/resources/${r.slug}`} className="group overflow-hidden rounded-3xl border border-site-line bg-white transition hover:-translate-y-1 hover:shadow-[0_24px_48px_-28px_rgba(0,29,63,0.5)]">
                <div className="relative aspect-[16/9]"><Image src={r.heroImg} alt="" fill sizes="(min-width: 1024px) 380px, 100vw" className="object-cover" /></div>
                <div className="p-6">
                  <h2 className="font-display text-xl font-extrabold leading-snug text-site-ink">{r.name}</h2>
                  <p className="mt-2 text-[15px] leading-relaxed text-site-text">{r.metaDesc}</p>
                  <span className="mt-4 inline-flex items-center gap-1.5 font-bold text-site-green">Read the guide <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden /></span>
                </div>
              </Link>
            ))}
          </div>
        </Container>
      </section>
      <CtaBanner />
    </>
  );
}
