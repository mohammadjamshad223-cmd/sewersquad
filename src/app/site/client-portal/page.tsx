import { ClipboardCheck, FileCheck2, Truck } from "lucide-react";
import { Container, FaqList, JsonLd, SectionHead } from "@/site/components/ui";
import { PageHero } from "@/site/components/page-hero";
import { PortalShowcase } from "@/site/components/portal-promo";
import { CtaBanner } from "@/site/components/cta-banner";
import { breadcrumbSchema, faqSchema, pageMeta } from "@/site/schema";
import type { Faq } from "@/site/content";

export const metadata = pageMeta({
  title: "Client Portal: Manifests Saved Automatically | Sewer Squad",
  description: "Every Sewer Squad service includes a free client portal. Waste manifests are saved automatically after each pump-out, so you're always ready for a grease trap inspection.",
  path: "/client-portal",
});

const steps = [
  { icon: Truck, title: "We service your trap", desc: "Our crew pumps your grease, grit or lint trap completely and hauls the waste to a licensed disposal facility." },
  { icon: FileCheck2, title: "Your manifest is saved automatically", desc: "The waste manifest from the visit goes straight into your client portal. There's nothing for you to file or keep track of." },
  { icon: ClipboardCheck, title: "You're inspection-ready", desc: "When an inspector asks for records, open the portal on your phone and show every manifest and service date in seconds." },
];

const faqs: Faq[] = [
  { q: "Does the client portal cost extra?", a: "No. The client portal comes free with Sewer Squad service." },
  { q: "Do I need to download an app?", a: "No. The portal works in the web browser on any phone, tablet or computer. Just sign in." },
  { q: "What's saved in the portal?", a: "Your waste manifests from every pump-out, your service history and upcoming services, documents, and your invoices and payments. You can also request service from it." },
  { q: "Can I show my records to an inspector?", a: "Yes. Open the portal on your phone or computer and pull up your manifests and service history during the inspection." },
  { q: "I manage several locations. Can I see all of them?", a: "Yes. Businesses with more than one location can see each location's services and manifests, and we can set up access for your managers." },
  { q: "How do I get access?", a: "Once you're a Sewer Squad customer, we set up your account and you sign in at the Client Portal. Already a customer and need help signing in? Call or text us." },
];

export default function ClientPortalPage() {
  const crumbs = [{ name: "Home", path: "/" }, { name: "Client Portal", path: "/client-portal" }];
  return (
    <>
      <JsonLd data={[faqSchema(faqs), breadcrumbSchema(crumbs)]} />
      <PageHero
        kicker="Client Portal"
        title="Never Scramble for a Manifest Again"
        sub="Every Sewer Squad service comes with a free, easy-to-use client portal. Your waste manifests are saved automatically, so you're always ready for an inspection."
        image="/jobs/team-and-fleet.webp"
        badges={["Manifests saved automatically", "Works on any phone", "Free with service"]}
        crumbs={crumbs}
      />
      <section className="py-14 sm:py-16">
        <Container>
          <SectionHead center kicker="How it works" title="Service done. Paperwork done." sub="You don't have to keep paper copies or search old emails. Here's what happens after every visit." />
          <ol className="mt-10 grid gap-5 md:grid-cols-3">
            {steps.map((s, i) => (
              <li key={s.title} className="rounded-3xl border border-site-line bg-white p-7">
                <div className="flex items-center gap-3">
                  <span className="grid size-11 place-items-center rounded-xl bg-site-navy text-site-lime"><s.icon className="size-5" aria-hidden /></span>
                  <span className="font-display text-sm font-extrabold uppercase tracking-[0.18em] text-site-green">Step {i + 1}</span>
                </div>
                <h3 className="mt-4 font-display text-xl font-extrabold text-site-ink">{s.title}</h3>
                <p className="mt-2 text-[15px] leading-relaxed text-site-text">{s.desc}</p>
              </li>
            ))}
          </ol>
        </Container>
      </section>
      <PortalShowcase link={false} />
      <section className="py-14 sm:py-16">
        <Container className="max-w-3xl">
          <SectionHead center title="Client portal questions" />
          <div className="mt-8"><FaqList faqs={faqs} /></div>
        </Container>
      </section>
      <CtaBanner title="Get service that keeps you inspection-ready" sub="Request service or call or text us. Your portal is set up with your first visit." />
    </>
  );
}
