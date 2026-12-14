import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { Container, FaqList, JsonLd, Kicker } from "@/site/components/ui";
import { PageHero } from "@/site/components/page-hero";
import { SideQuote } from "@/site/components/side-quote";
import { Blocks } from "@/site/components/blocks";
import { CtaBanner } from "@/site/components/cta-banner";
import { findResource, resources } from "@/site/content";
import { publishedSitePage, publishedSitePages } from "@/server/services/site-pages";
import { articleSchema, breadcrumbSchema, faqSchema, pageMeta } from "@/site/schema";

// Pages added from the admin or the API render on first visit and are refreshed when they change.
// Unknown slugs fall through to notFound(), which renders the website 404 page.
export const dynamicParams = true;
export const revalidate = 3600;
export const generateStaticParams = () => resources.map((s) => ({ slug: s.slug }));

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const slug = (await params).slug;
  const s = findResource(slug);
  if (!s) {
    const p = await publishedSitePage(slug);
    return p ? pageMeta({ title: p.metaTitle, description: p.metaDescription, path: `/resources/${p.slug}`, image: p.heroImage }) : {};
  }
  return pageMeta({ title: s.metaTitle, description: s.metaDesc, path: `/resources/${s.slug}`, image: s.heroImg });
}

export default async function ResourcePage({ params }: { params: Promise<{ slug: string }> }) {
  const slug = (await params).slug;
  const s = findResource(slug) ?? toResource(await publishedSitePage(slug));
  if (!s) notFound();
  const path = `/resources/${s.slug}`;
  const crumbs = [{ name: "Home", path: "/" }, { name: "Resources", path: "/resources" }, { name: s.name, path }];
  const more = [...(await publishedSitePages()).map((p) => ({ slug: p.slug, name: p.title })), ...resources].filter((r) => r.slug !== s.slug).slice(0, 8);

  return (
    <>
      <JsonLd data={[articleSchema({ headline: s.h1, description: s.metaDesc, url: path, image: s.heroImg }), faqSchema(s.faqs), breadcrumbSchema(crumbs)]} />
      <PageHero kicker="Guide" title={s.h1} sub={s.metaDesc} image={s.heroImg} crumbs={crumbs} actions={false} />

      <section className="py-14 sm:py-16">
        <Container className="grid gap-12 lg:grid-cols-[1fr_400px]">
          <article className="grid gap-12">
            <Blocks blocks={s.blocks} />
            <p className="rounded-2xl bg-site-mint p-6 font-display text-xl font-extrabold leading-snug text-site-ink">{s.cta}</p>
            {s.faqs.length > 0 && (
              <div>
                <h2 className="mb-6 font-display text-2xl font-extrabold text-site-ink sm:text-3xl">Frequently asked questions</h2>
                <FaqList faqs={s.faqs} />
              </div>
            )}
            <div>
              <Kicker>Keep reading</Kicker>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {more.map((r) => (
                  <Link key={r.slug} href={`/resources/${r.slug}`} className="group flex items-center justify-between gap-4 rounded-2xl border border-site-line p-5 hover:border-site-lime">
                    <span className="font-bold leading-snug text-site-ink">{r.name}</span>
                    <ArrowRight className="size-4 shrink-0 text-site-green transition-transform group-hover:translate-x-1" aria-hidden />
                  </Link>
                ))}
              </div>
            </div>
          </article>
          <SideQuote location={`resource:${s.slug}`} />
        </Container>
      </section>
      <CtaBanner />
    </>
  );
}

/** A database page in the same shape as the built-in guides. */
function toResource(p: Awaited<ReturnType<typeof publishedSitePage>>) {
  if (!p) return null;
  return {
    slug: p.slug,
    name: p.title,
    h1: p.title,
    metaDesc: p.metaDescription,
    heroImg: p.heroImage,
    blocks: p.blocks,
    faqs: p.faqs,
    cta: p.cta ?? "Need your grease trap pumped? Call or text Sewer Squad 24/7. We service traps anywhere in Greater Houston, with a manifest every visit.",
  };
}
