import Image from "next/image";
import { notFound } from "next/navigation";
import { Container, JsonLd } from "@/site/components/ui";
import { PageHero } from "@/site/components/page-hero";
import { SideQuote } from "@/site/components/side-quote";
import { Blocks } from "@/site/components/blocks";
import { CtaBanner } from "@/site/components/cta-banner";
import { findIndustry, industries } from "@/site/content";
import { breadcrumbSchema, pageMeta, serviceSchema } from "@/site/schema";
import { PortalBand } from "@/site/components/portal-promo";

// Unknown slugs fall through to notFound(), which renders the website 404 page.
export const dynamicParams = true;
export const generateStaticParams = () => industries.map((s) => ({ slug: s.slug }));

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const s = findIndustry((await params).slug);
  if (!s) return {};
  return pageMeta({ title: s.metaTitle, description: s.metaDesc, path: `/industries/${s.slug}`, image: s.heroImg });
}

const alt = (src: string) => `Sewer Squad ${src.split("/").pop()!.replace(/\.\w+$/, "").replace(/-/g, " ")}`;

export default async function IndustryPage({ params }: { params: Promise<{ slug: string }> }) {
  const s = findIndustry((await params).slug);
  if (!s) notFound();
  const path = `/industries/${s.slug}`;
  const crumbs = [{ name: "Home", path: "/" }, { name: "Who We Serve", path: "/who-we-serve" }, { name: s.name, path }];
  const [lead, ...rest] = s.blocks;

  return (
    <>
      <JsonLd data={[serviceSchema({ name: s.h1, description: s.metaDesc, url: path, serviceType: `${s.name} grease, grit and lint trap service` }), breadcrumbSchema(crumbs)]} />
      <PageHero kicker={`Industries · ${s.name}`} title={s.h1} sub={lead?.type === "para" ? lead.text : undefined} image={s.heroImg} crumbs={crumbs} />

      <section className="py-14 sm:py-16">
        <Container className="grid gap-12 lg:grid-cols-[1fr_400px]">
          <div className="grid gap-10">
            <Blocks blocks={lead?.type === "para" ? rest : s.blocks} />
            {s.gallery.length > 0 && (
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                {s.gallery.map((g) => (
                  <div key={g} className="relative aspect-[4/3] overflow-hidden rounded-2xl">
                    <Image src={g} alt={alt(g)} fill sizes="(min-width: 1024px) 250px, 50vw" className="object-cover" />
                  </div>
                ))}
              </div>
            )}
            <p className="rounded-2xl bg-site-mint p-6 font-display text-xl font-extrabold leading-snug text-site-ink">{s.cta}</p>
          </div>
          <SideQuote location={`industry:${s.slug}`} />
        </Container>
      </section>
      <PortalBand />
      <CtaBanner />
    </>
  );
}
