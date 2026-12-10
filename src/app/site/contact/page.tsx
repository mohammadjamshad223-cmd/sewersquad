import { Clock, Mail, MapPin, MessageSquareText, Phone, Star, Tag, UserRound } from "lucide-react";
import { Container, FaqList, JsonLd, SectionHead } from "@/site/components/ui";
import { QuoteForm } from "@/site/components/quote-form";
import { PORTAL_LOGIN, abs, company, directionsUrl, smsHref, telHref } from "@/site/config";
import { contactFaqs, serviceOptions } from "@/site/content";
import { breadcrumbSchema, faqSchema, localBusiness, pageMeta } from "@/site/schema";

export const metadata = pageMeta({
  title: "Contact Sewer Squad | Free Quotes & 24/7 Service Houston",
  description: "Call Sewer Squad for grease trap, grit trap and septic service across Greater Houston. Free quotes, 24/7 emergency response.",
  path: "/contact",
});

export default function ContactPage() {
  const crumbs = [{ name: "Home", path: "/" }, { name: "Contact", path: "/contact" }];
  const items = [
    { icon: Phone, label: "Call us", value: company.phoneDisplay, href: telHref },
    { icon: MessageSquareText, label: "Text us", value: company.phoneDisplay, href: smsHref },
    { icon: Mail, label: "Email us", value: company.email, href: `mailto:${company.email}` },
    { icon: Clock, label: "Business hours", value: "Sun–Sat, open 24 hours" },
    { icon: MapPin, label: "Office & service area", value: `${company.address.street}, ${company.address.city}, ${company.address.region} ${company.address.postalCode}`, href: directionsUrl },
  ];
  return (
    <>
      <JsonLd data={[{ "@context": "https://schema.org", "@type": "ContactPage", name: "Contact Sewer Squad", url: abs("/contact"), about: { "@id": `${abs("/")}/#business` } }, localBusiness(), faqSchema(contactFaqs), breadcrumbSchema(crumbs)]} />
      <section className="relative overflow-hidden bg-site-deep py-12 text-white sm:py-16">
        <div aria-hidden className="absolute -right-24 -top-24 size-96 rounded-full bg-site-lime/10 blur-3xl" />
        <Container className="relative grid gap-10 lg:grid-cols-[0.85fr_1.15fr]">
          <div>
            <p className="text-xs font-extrabold uppercase tracking-[0.22em] text-site-lime">Get in touch</p>
            <h1 className="mt-3 font-display text-4xl font-black leading-[1.05] tracking-tight sm:text-5xl">Have a Question? We&apos;ll Get Back to You.</h1>
            <p className="mt-4 text-lg text-white/80">Fill out the form or call us directly. We respond 24/7.</p>
            <p className="mt-5 inline-flex items-center gap-2 rounded-full bg-site-lime px-4 py-1.5 text-sm font-extrabold uppercase tracking-wide text-site-deep"><Tag className="size-4" aria-hidden /> {company.firstServiceOffer}</p>
            <ul className="mt-8 grid gap-4">
              {items.map((it) => (
                <li key={it.label} className="flex gap-4">
                  <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-white/10 text-site-lime"><it.icon className="size-5" aria-hidden /></span>
                  <span>
                    <span className="block text-xs font-bold uppercase tracking-wider text-white/60">{it.label}</span>
                    {it.href ? <a href={it.href} className="font-semibold hover:text-site-lime" {...(it.href.startsWith("http") ? { target: "_blank", rel: "noopener" } : {})}>{it.value}</a> : <span className="font-semibold">{it.value}</span>}
                  </span>
                </li>
              ))}
            </ul>
            <div className="mt-8 flex flex-wrap gap-3">
              <a href={PORTAL_LOGIN} className="inline-flex items-center gap-2 rounded-xl border border-white/30 px-4 py-2.5 text-sm font-semibold hover:bg-white/10"><UserRound className="size-4" aria-hidden /> Existing customer? Log in</a>
              <a href={company.reviewUrl} target="_blank" rel="noopener" className="inline-flex items-center gap-2 rounded-xl border border-white/30 px-4 py-2.5 text-sm font-semibold hover:bg-white/10"><Star className="size-4 text-site-lime" aria-hidden /> Leave us a Google review</a>
            </div>
          </div>
          <div className="rounded-3xl bg-white p-6 text-site-ink shadow-2xl sm:p-8">
            <h2 className="mb-5 font-display text-2xl font-extrabold">Request service or a free quote</h2>
            <QuoteForm location="contact" services={serviceOptions} />
          </div>
        </Container>
      </section>
      <section className="py-14 sm:py-16">
        <Container className="max-w-3xl">
          <SectionHead center kicker="FAQ" title="Frequently Asked" className="mb-8" />
          <FaqList faqs={contactFaqs} />
        </Container>
      </section>
    </>
  );
}
