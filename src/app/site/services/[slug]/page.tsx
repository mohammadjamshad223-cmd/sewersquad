import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { CheckList, Container, FaqList, JsonLd, Rich, SectionHead } from "@/site/components/ui";
import { PageHero } from "@/site/components/page-hero";
import { SideQuote } from "@/site/components/side-quote";
import { RelatedLinks } from "@/site/components/blocks";
import { CtaBanner } from "@/site/components/cta-banner";
import { allServicePages, findService, services } from "@/site/content";
import { breadcrumbSchema, faqSchema, pageMeta, serviceSchema } from "@/site/schema";
import { PortalBand } from "@/site/components/portal-promo";

// Unknown slugs fall through to notFound(), which renders the website 404 page.
export const dynamicParams = true;
export const generateStaticParams = () => allServicePages.map((s) => ({ slug: s.slug }));

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const s = findService((await params).slug);
  if (!s) return {};
  return pageMeta({ title: s.metaTitle, description: s.metaDesc, path: `/services/${s.slug}`, image: s.heroImg });
}

export default async function ServicePage({ params }: { params: Promise<{ slug: string }> }) {
  const s = findService((await params).slug);
  if (!s) notFound();
  const path = `/services/${s.slug}`;
  const crumbs = s.crumbs ?? [{ name: "Home", path: "/" }, { name: "Services", path: "/services" }, { name: s.title, path }];
  const serviceName = s.title.replace(/ in .*$/, "");
  const defaultService = services.find((x) => x.title === s.title) ? s.title : s.slug.startsWith("grease-trap-pumping") ? "Grease Trap Pumping" : "";

  return (
    <>
      <JsonLd data={[serviceSchema({ name: s.heroHeadline, description: s.metaDesc, url: path, serviceType: serviceName, city: s.city ?? "Houston" }), faqSchema(s.faqs), breadcrumbSchema(crumbs)]} />
      <PageHero kicker={s.city ? `${s.city}, TX` : "Commercial service"} title={s.heroHeadline} sub={s.heroSub} image={s.heroImg} imageAlt={s.heroAlt ?? ""} crumbs={crumbs} badges={s.badges} />

      <section className="py-14 sm:py-16">
        <Container className="grid gap-12 lg:grid-cols-[1fr_400px]">
          <div className="grid gap-12">
            {s.back && (
              <Link href={s.back.to} className="-mb-6 inline-flex items-center gap-1.5 text-sm font-bold text-site-green hover:text-site-navy">
                <ArrowLeft className="size-4" aria-hidden /> {s.back.label.replace(/^←\s*/, "")}
              </Link>
            )}
            <div className="grid gap-4">
              {s.intro.map((p) => <p key={p.slice(0, 40)} className="text-[17px] leading-relaxed text-site-text"><Rich text={p} /></p>)}
            </div>

            <div className="rounded-3xl bg-site-mist p-6 sm:p-8">
              <h2 className="font-display text-2xl font-extrabold text-site-ink sm:text-3xl">{s.includedTitle}</h2>
              <CheckList items={s.included} className="mt-5" />
            </div>

            {s.figure && (
              <figure>
                <Image src={s.figure.src} alt={s.figure.alt} width={s.figure.w} height={s.figure.h} className="w-full rounded-3xl" sizes="(min-width: 1024px) 760px, 100vw" />
                <figcaption className="mt-2 text-sm text-site-text">{s.figure.cap}</figcaption>
              </figure>
            )}

            <div>
              <h2 className="font-display text-2xl font-extrabold text-site-ink sm:text-3xl">{s.whyTitle ?? "Why it matters"}</h2>
              <div className="mt-4 grid gap-4">
                {s.whyMatters.map((p) => <p key={p.slice(0, 40)} className="text-[17px] leading-relaxed text-site-text"><Rich text={p} /></p>)}
              </div>
            </div>

            <div>
              <h2 className="font-display text-2xl font-extrabold text-site-ink sm:text-3xl">Who needs this service</h2>
              <div className="mt-5 grid gap-3 sm:grid-cols-2">
                {s.whoNeeds.map((w) => (
                  <div key={w.type} className="rounded-2xl border border-site-line bg-white p-5">
                    <h3 className="font-display text-lg font-extrabold text-site-ink">{w.type}</h3>
                    <p className="mt-1.5 text-[15px] leading-relaxed text-site-text"><Rich text={w.desc} /></p>
                  </div>
                ))}
              </div>
            </div>
          </div>
          <SideQuote location={`service:${s.slug}`} defaultService={defaultService} />
        </Container>
      </section>

      <section className="bg-site-navy py-14 text-white sm:py-16">
        <Container>
          <p className="text-xs font-extrabold uppercase tracking-[0.22em] text-site-lime">Our process</p>
          <h2 className="mt-2 font-display text-3xl font-extrabold">How it works</h2>
          <ol className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {s.process.map((p) => (
              <li key={p.step} className="rounded-2xl bg-white/5 p-6 ring-1 ring-white/10">
                <span className="font-display text-4xl font-black text-site-lime">{p.step}</span>
                <h3 className="mt-2 font-display text-lg font-extrabold">{p.title}</h3>
                <p className="mt-1.5 text-[15px] leading-relaxed text-white/75"><Rich text={p.desc} /></p>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      <section className="py-14 sm:py-16">
        <Container className="grid gap-14">
          <div className="mx-auto w-full max-w-3xl">
            <SectionHead center kicker="FAQ" title="Common questions" className="mb-8" />
            <FaqList faqs={s.faqs} />
          </div>
          {s.related && <RelatedLinks kicker={s.related.kicker} title={s.related.title} items={s.related.items} />}
        </Container>
      </section>

      <PortalBand />
      <CtaBanner title={s.ctaHeadline} sub={s.ctaSub} />
      {s.ctaFoot && <p className="-mt-8 pb-10 text-center text-sm text-site-text">{s.ctaFoot.join(" · ")}</p>}
    </>
  );
}
