import Image from "next/image";
import { notFound } from "next/navigation";
import { CheckCircle2, Phone } from "lucide-react";
import { CallBtn, TextBtn, CheckList, Container, Kicker } from "@/site/components/ui";
import { QuoteForm } from "@/site/components/quote-form";
import { CtaBanner } from "@/site/components/cta-banner";
import { company, telHref } from "@/site/config";
import { ads, findAd, serviceOptions } from "@/site/content";
import { pageMeta } from "@/site/schema";

/** Google Ads landing pages: same addresses as before, kept out of search results (noindex). */
// Unknown slugs fall through to notFound(), which renders the website 404 page.
export const dynamicParams = true;
export const generateStaticParams = () => ads.map((s) => ({ slug: s.slug }));

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const s = findAd((await params).slug);
  if (!s) return {};
  return pageMeta({ title: s.metaTitle, description: s.metaDesc, path: `/lp/${s.slug}`, image: s.heroImg, noindex: true });
}

export default async function AdLandingPage({ params }: { params: Promise<{ slug: string }> }) {
  const s = findAd((await params).slug);
  if (!s) notFound();
  const mid = typeof s.midCta === "string" ? { title: s.midCta, sub: "" } : { title: String(s.midCta.title ?? ""), sub: String(s.midCta.sub ?? "") };
  const defaultService = serviceOptions.includes(s.name) ? s.name : "";

  return (
    <>
      <section className="relative overflow-hidden bg-site-deep text-white">
        <Image src={s.heroImg} alt="" fill priority sizes="100vw" className="object-cover opacity-25" />
        <div aria-hidden className="absolute inset-0 bg-gradient-to-br from-site-deep via-site-deep/90 to-site-navy/80" />
        <Container className="relative grid gap-10 py-12 sm:py-16 lg:grid-cols-[1fr_460px] lg:items-start">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.22em] text-site-lime">{s.eyebrow}</p>
            <h1 className="mt-3 font-display text-4xl font-black leading-[1.05] tracking-tight sm:text-5xl">{s.h1}</h1>
            <p className="mt-5 text-lg leading-relaxed text-white/85">{s.sub}</p>
            <ul className="mt-6 grid gap-2.5">
              {s.heroBullets.map((b) => <li key={b} className="flex items-center gap-2.5 font-semibold"><CheckCircle2 className="size-5 text-site-lime" aria-hidden /> {b}</li>)}
            </ul>
            <a href={telHref} className="mt-8 inline-flex items-center gap-3 rounded-2xl bg-site-lime px-6 py-4 font-display text-xl font-extrabold text-site-deep hover:bg-site-lime-hover">
              <Phone className="size-6" aria-hidden /> {company.phoneDisplay}
            </a>
            <p className="mt-2 text-sm text-white/70">Open 24/7 · {company.firstServiceOffer}</p>
          </div>
          <div className="rounded-3xl bg-white p-6 text-site-ink shadow-2xl sm:p-7">
            <h2 className="font-display text-2xl font-extrabold">{s.formTitle}</h2>
            <p className="mb-5 mt-1.5 text-sm text-site-text">{s.formSub}</p>
            <QuoteForm location={`lp:${s.slug}`} services={serviceOptions} defaultService={defaultService} submitLabel="Get My Free Estimate" />
          </div>
        </Container>
      </section>

      <section className="py-14 sm:py-16">
        <Container>
          <div className="max-w-2xl">
            <h2 className="font-display text-3xl font-extrabold text-site-ink">{s.galleryTitle}</h2>
            <p className="mt-2 text-site-text">{s.gallerySub}</p>
          </div>
          <div className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-5">
            {s.gallery.map((g) => (
              <figure key={g.src} className="relative aspect-square overflow-hidden rounded-2xl">
                <Image src={g.src} alt={g.alt} fill sizes="(min-width: 768px) 20vw, 50vw" className="object-cover" />
                {g.caption && <figcaption className="absolute left-3 top-3 rounded-full bg-site-navy/90 px-3 py-1 text-xs font-bold text-white">{g.caption}</figcaption>}
              </figure>
            ))}
          </div>
        </Container>
      </section>

      <section className="bg-site-mist py-14 sm:py-16">
        <Container className="grid gap-10 lg:grid-cols-2 lg:items-center">
          <div className="relative aspect-[4/3] overflow-hidden rounded-3xl">
            <Image src={s.benefitsImg} alt="" fill sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover" />
            <div className="absolute inset-x-4 bottom-4 rounded-2xl bg-site-navy/90 p-5 text-white backdrop-blur">
              <p className="font-display text-lg font-extrabold">{s.benefitsImgTitle}</p>
              <p className="text-sm text-white/80">{s.benefitsImgText}</p>
            </div>
          </div>
          <div>
            <h2 className="font-display text-3xl font-extrabold text-site-ink">{s.benefitsTitle}</h2>
            <p className="mt-3 text-site-text">{s.benefitsSub}</p>
            <div className="mt-6 grid gap-4 sm:grid-cols-2">
              {s.benefits.map((b) => (
                <div key={b.title} className="rounded-2xl bg-white p-5 shadow-sm">
                  <h3 className="font-display text-lg font-extrabold text-site-ink">{b.title}</h3>
                  <p className="mt-1 text-[15px] leading-relaxed text-site-text">{b.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </Container>
      </section>

      <section className="bg-site-navy py-10 text-white">
        <Container className="flex flex-col items-start justify-between gap-5 md:flex-row md:items-center">
          <div>
            <h2 className="font-display text-2xl font-extrabold">{mid.title}</h2>
            {mid.sub && <p className="mt-1 text-white/80">{mid.sub}</p>}
          </div>
          <CallBtn />
          <TextBtn />
        </Container>
      </section>

      <section className="py-14 sm:py-16">
        <Container>
          <Kicker>What we do</Kicker>
          <h2 className="mt-2 font-display text-3xl font-extrabold text-site-ink">{s.offeringsTitle}</h2>
          <p className="mt-2 max-w-2xl text-site-text">{s.offeringsSub}</p>
          <div className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {s.offerings.map((o) => (
              <div key={o.title} className="rounded-2xl border border-site-line p-6">
                <CheckList items={[o.title]} className="font-display text-lg font-extrabold [&_span]:text-site-ink" />
                <p className="mt-2 text-[15px] leading-relaxed text-site-text">{o.desc}</p>
              </div>
            ))}
          </div>
        </Container>
      </section>

      <CtaBanner title={s.finalTitle} sub={s.finalSub} />
    </>
  );
}
