import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Calculator, Clock, MapPin, ShieldCheck, Star, UserRound } from "lucide-react";
import { Btn, CheckList, Container, JsonLd, Kicker, RequestBtn, SectionHead } from "@/site/components/ui";
import { CtaBanner } from "@/site/components/cta-banner";
import { QuoteForm } from "@/site/components/quote-form";
import { Icon, industryIcon } from "@/site/components/icons";
import { coreServices } from "@/site/nav";
import { PORTAL_LOGIN, company } from "@/site/config";
import { cities, homeDocs, homeProcess, homeWhy, industries, serviceOptions, testimonials } from "@/site/content";
import { localBusiness, pageMeta } from "@/site/schema";
import { PortalShowcase } from "@/site/components/portal-promo";

export const metadata = pageMeta({
  title: "Commercial Grease Trap Cleaning Houston | Sewer Squad",
  description: "Commercial grease trap, grit trap, lint trap & septic services across Greater Houston. Licensed, documented, 24/7 emergency response. Get a free quote.",
  path: "/",
});

const features = [
  { icon: ShieldCheck, title: "Houston FOG Rules", text: "Houston requires a full pump-out at least every 90 days and a manifest on file. We track both for you.", cta: "Read the Rules", href: "/resources/houston-grease-trap-regulations" },
  { icon: Calculator, title: "Get a Rough Estimate", text: "Tell us your trap size or send a photo, and we'll quote routine pumping or an urgent cleanout.", cta: "Get an Estimate", href: "/contact" },
  { icon: MapPin, title: "30 Local Service Areas", text: "Our trucks cover Greater Houston every day, from Conroe to Galveston.", cta: "Our Service Areas", href: "/service-areas" },
];

export default function HomePage() {
  return (
    <>
      <JsonLd data={[localBusiness()]} />

      {/* Hero */}
      <section className="relative overflow-hidden bg-gradient-to-br from-white via-site-mist to-white">
        <div aria-hidden className="pointer-events-none absolute -left-40 top-10 size-[420px] rounded-full bg-site-lime/10 blur-3xl" />
        <Container className="relative py-10 sm:py-12 lg:flex lg:min-h-[540px] lg:items-center lg:py-16">
          <div className="relative z-10 lg:w-[46%]">
            <span className="inline-flex items-center gap-2 rounded-full border border-site-line bg-white px-3.5 py-1.5 text-xs font-extrabold uppercase tracking-widest text-site-ink shadow-sm">
              <span className="relative flex size-2.5"><span className="absolute inline-flex size-full animate-ping rounded-full bg-site-lime opacity-60" /><span className="relative inline-flex size-2.5 rounded-full bg-site-green" /></span>
              Available 24/7
            </span>
            <h1 className="mt-5 font-display text-[2.6rem] font-black leading-[1.02] tracking-tight text-site-ink sm:text-6xl">
              Grease Traps Pumped.
              <span className="block text-[#5DA328]">Paperwork Handled.</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-site-text">
              Grease trap cleaning & pumping, grit trap, lint trap, septic and hydro jetting services for commercial businesses across Greater Houston.
            </p>
            <div className="mt-7 flex flex-col gap-3 sm:flex-row">
              <RequestBtn className="px-6 py-3.5 text-base" />
              <Btn href={PORTAL_LOGIN} variant="outline" className="px-6 py-3.5 text-base"><UserRound className="size-5" aria-hidden /> Client Portal</Btn>
            </div>
            <ul className="mt-7 flex flex-wrap gap-x-6 gap-y-3 text-sm font-semibold text-site-ink">
              <li className="flex items-center gap-2"><ShieldCheck className="size-5 text-site-green" aria-hidden /> Licensed & Insured</li>
              <li className="flex items-center gap-2"><Clock className="size-5 text-site-green" aria-hidden /> 24/7 Service</li>
              <li className="flex items-center gap-2"><MapPin className="size-5 text-site-green" aria-hidden /> Greater Houston</li>
            </ul>
          </div>
        </Container>
        <div className="relative h-[300px] sm:h-[420px] lg:absolute lg:inset-y-0 lg:right-0 lg:h-auto lg:w-[54%]">
          <div aria-hidden className="absolute inset-y-0 left-0 hidden w-full bg-site-lime lg:block [clip-path:polygon(9%_0,13%_0,4%_100%,0_100%)]" />
          <div className="absolute inset-0 lg:[clip-path:polygon(14%_0,100%_0,100%_100%,5%_100%)]">
            <Image src="/site/hero-technician.webp" alt="Sewer Squad technician in front of the company's vacuum truck fleet" fill priority sizes="(min-width: 1024px) 56vw, 100vw" className="object-cover object-[22%_center] lg:object-[18%_center]" />
            <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-transparent" />
          </div>
        </div>
      </section>

      {/* Services */}
      <section className="py-14 sm:py-20">
        <Container>
          <SectionHead center kicker="Our Services" title="What We Pump, Clean and Haul" sub="Traps, tanks and drain lines for commercial kitchens, car washes, laundries and homes." />
          <div className="mt-10 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 lg:grid-cols-6">
            {coreServices.map((s) => (
              <Link key={s.slug} href={`/services/${s.slug}`} className="group flex flex-col rounded-2xl border border-site-line bg-white p-5 shadow-[0_8px_24px_-18px_rgba(0,29,63,0.5)] transition hover:-translate-y-1 hover:border-site-lime hover:shadow-[0_18px_40px_-20px_rgba(0,29,63,0.45)]">
                <span className="grid size-12 place-items-center rounded-xl bg-site-mint text-site-green transition-colors group-hover:bg-site-lime group-hover:text-site-deep">
                  <Icon name={s.icon} className="size-6" />
                </span>
                <span className="mt-4 font-display text-lg font-extrabold leading-tight text-site-ink">{s.label}</span>
                <span className="mt-auto flex items-center gap-1.5 pt-4 text-sm font-bold text-site-green">Learn More <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden /></span>
              </Link>
            ))}
          </div>

          <div className="mt-6 grid gap-4 md:grid-cols-3">
            {features.map((f) => (
              <Link key={f.title} href={f.href} className="group flex gap-4 rounded-2xl bg-site-mist p-6 transition hover:bg-site-mint">
                <span className="grid size-14 shrink-0 place-items-center rounded-full bg-white text-site-green shadow-sm"><f.icon className="size-7" aria-hidden /></span>
                <span>
                  <span className="block font-display text-xl font-extrabold text-site-ink">{f.title}</span>
                  <span className="mt-1 block text-[15px] leading-relaxed text-site-text">{f.text}</span>
                  <span className="mt-2 inline-flex items-center gap-1.5 font-bold text-site-green">{f.cta} <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" aria-hidden /></span>
                </span>
              </Link>
            ))}
          </div>
        </Container>
      </section>

      {/* Client portal */}
      <PortalShowcase />

      {/* Testimonials */}
      <section className="pb-6">
        <Container className="grid gap-8 lg:grid-cols-[0.9fr_2.1fr] lg:items-center">
          <div>
            <Kicker>What our customers say</Kicker>
            <h2 className="mt-2 font-display text-4xl font-black leading-[1.05] tracking-tight text-site-ink">Trusted by<br />Local Businesses</h2>
            <p className="mt-3 text-site-text">Restaurants, hotels and school kitchens across Houston use Sewer Squad for scheduled and emergency service.</p>
            <a href={company.reviewUrl} target="_blank" rel="noopener" className="mt-4 inline-flex items-center gap-1.5 font-bold text-site-green hover:text-site-navy">Leave us a Google review <ArrowRight className="size-4" aria-hidden /></a>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {testimonials.slice(0, 3).map((t) => (
              <figure key={t.name} className="flex flex-col rounded-2xl border border-site-line bg-white p-6 shadow-[0_8px_24px_-18px_rgba(0,29,63,0.5)]">
                <div className="flex gap-0.5 text-site-green" aria-label="5 out of 5 stars">{Array.from({ length: 5 }, (_, i) => <Star key={i} className="size-4 fill-current" aria-hidden />)}</div>
                <blockquote className="mt-3 flex-1 italic leading-relaxed text-site-ink">“{t.quote}”</blockquote>
                <figcaption className="mt-5 flex items-center gap-3">
                  <span className="grid size-10 place-items-center rounded-full bg-site-mist font-display font-extrabold text-site-navy">{t.initials}</span>
                  <span className="text-sm"><span className="block font-bold text-site-ink">{t.name}</span><span className="text-site-text">{t.detail}</span></span>
                </figcaption>
              </figure>
            ))}
          </div>
        </Container>
      </section>

      <CtaBanner />

      {/* How it works */}
      <section className="bg-site-mist py-14 sm:py-20">
        <Container>
          <SectionHead center kicker="How it works" title="What happens on a grease trap visit" sub="Four steps, scheduled around your kitchen's hours, including early mornings and overnight." />
          <ol className="mt-10 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {homeProcess.map((p) => (
              <li key={p.number} className="relative rounded-2xl bg-white p-6 shadow-sm">
                <span className="font-display text-4xl font-black text-site-lime">{p.number}</span>
                <h3 className="mt-2 font-display text-xl font-extrabold text-site-ink">{p.title}</h3>
                <p className="mt-2 leading-relaxed text-site-text">{p.desc}</p>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      {/* What each service covers */}
      <section className="py-14 sm:py-20">
        <Container>
          <SectionHead kicker="What we do" title="Commercial liquid waste services, start to finish" sub="One-time service, emergency help, or a recurring maintenance plan set to your trap size and the FOG rules where you are." />
          <div className="mt-8 grid gap-x-10 gap-y-6 md:grid-cols-2 lg:grid-cols-3">
            {coreServices.map((s) => (
              <div key={s.slug} className="flex gap-4">
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-site-navy text-site-lime"><Icon name={s.icon} className="size-5" /></span>
                <div>
                  <h3 className="font-display text-lg font-extrabold text-site-ink"><Link href={`/services/${s.slug}`} className="hover:text-site-green">{s.label}</Link></h3>
                  <p className="mt-1 text-[15px] leading-relaxed text-site-text">{s.desc}</p>
                </div>
              </div>
            ))}
          </div>
        </Container>
      </section>

      {/* Why us + documentation */}
      <section className="bg-site-mist py-14 sm:py-20">
        <Container className="grid gap-12 lg:grid-cols-2">
          <div>
            <SectionHead kicker="Why Sewer Squad" title="Full pump-outs and full paperwork" sub="We empty the whole trap, haul the waste to a licensed facility, and leave you the records an inspector asks for." />
            <div className="mt-8 grid gap-5 sm:grid-cols-2">
              {homeWhy.map((w) => (
                <div key={w.title}>
                  <h3 className="font-display text-lg font-extrabold text-site-ink">{w.title}</h3>
                  <p className="mt-1.5 leading-relaxed text-site-text">{w.desc}</p>
                </div>
              ))}
            </div>
            <p className="mt-8 rounded-2xl bg-site-mint p-5 font-semibold text-site-ink">New customers: {company.firstServiceOffer}. <Link href="/contact" className="text-site-green underline underline-offset-2">Request service</Link></p>
          </div>
          <div className="rounded-3xl bg-site-navy p-6 text-white sm:p-8">
            <Kicker className="text-site-lime">Compliance, documented</Kicker>
            <h2 className="mt-2 font-display text-3xl font-extrabold">The paperwork inspectors ask for, after every visit</h2>
            <div className="mt-6 grid gap-5">
              {homeDocs.map((d) => (
                <div key={d.title} className="rounded-2xl bg-white/5 p-5 ring-1 ring-white/10">
                  <div className="flex items-center justify-between gap-3">
                    <h3 className="font-display text-lg font-extrabold">{d.title}</h3>
                    <span className="rounded-full bg-site-lime/15 px-2.5 py-0.5 text-xs font-bold text-site-lime">{d.badge}</span>
                  </div>
                  <p className="mt-1.5 text-sm leading-relaxed text-white/75">{d.text}</p>
                  <CheckList dark items={d.list} className="mt-3 text-sm" />
                </div>
              ))}
            </div>
          </div>
        </Container>
      </section>

      {/* Industries + areas */}
      <section className="py-14 sm:py-20">
        <Container className="grid gap-12 lg:grid-cols-2">
          <div>
            <SectionHead kicker="Who we serve" title="Built for commercial sites" sub="Single restaurants, multi-site chains, hotels, schools and car washes. We set each site's schedule by how fast its trap fills." />
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              {industries.map((i) => {
                const I = industryIcon(i.slug);
                return (
                  <Link key={i.slug} href={`/industries/${i.slug}`} className="flex items-center gap-3 rounded-xl bg-white p-3.5 font-semibold text-site-ink shadow-sm hover:text-site-green">
                    <I className="size-5 text-site-green" aria-hidden /> {i.name}
                  </Link>
                );
              })}
            </div>
          </div>
          <div>
            <SectionHead kicker="Service areas" title="Across Greater Houston" sub="Our trucks run every day from Conroe to Galveston." />
            <div className="mt-6 flex flex-wrap gap-2">
              {cities.map((c) => (
                <Link key={c.slug} href={`/service-areas/${c.slug}`} className="rounded-full border border-site-line bg-white px-3.5 py-1.5 text-sm font-semibold text-site-ink hover:border-site-lime hover:text-site-green">{c.city}</Link>
              ))}
            </div>
          </div>
        </Container>
      </section>

      {/* Quote */}
      <section id="quote" className="bg-site-mist py-14 sm:py-20">
        <Container className="grid gap-10 lg:grid-cols-[0.9fr_1.1fr]">
          <div>
            <SectionHead kicker="Free quote" title="Tell us what you need" sub="Ask about scheduling, request service, or ask which plan fits your business, and we'll get back to you. For an overflow or backup, call instead: we answer 24/7." />
            <div className="relative mt-8 hidden aspect-[4/3] overflow-hidden rounded-3xl lg:block">
              <Image src="/jobs/team-and-fleet.webp" alt="Sewer Squad technicians and vacuum truck fleet" fill sizes="40vw" className="object-cover" />
            </div>
          </div>
          <div className="rounded-3xl border border-site-line bg-white p-6 shadow-[0_24px_60px_-30px_rgba(0,29,63,0.45)] sm:p-8">
            <QuoteForm location="home" services={serviceOptions} />
          </div>
        </Container>
      </section>
    </>
  );
}
