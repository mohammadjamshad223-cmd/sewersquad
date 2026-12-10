import Link from "next/link";
import { Container, JsonLd, Rich } from "./ui";
import { addressLine, company } from "@/site/config";
import { legal } from "@/site/content";
import { breadcrumbSchema } from "@/site/schema";

export function LegalPage({ doc }: { doc: "privacy" | "terms" }) {
  const d = legal[doc];
  const other = doc === "privacy" ? legal.terms : legal.privacy;
  return (
    <>
      <JsonLd data={[breadcrumbSchema([{ name: "Home", path: "/" }, { name: d.title, path: d.path }])]} />
      <section className="bg-site-deep py-12 text-white sm:py-16">
        <Container className="max-w-3xl">
          <p className="text-xs font-extrabold uppercase tracking-[0.22em] text-site-lime">Legal</p>
          <h1 className="mt-2 font-display text-4xl font-black sm:text-5xl">{d.title}</h1>
          <p className="mt-3 text-white/70">Last updated {company.legalUpdated}</p>
        </Container>
      </section>
      <section className="py-12 sm:py-16">
        <Container className="max-w-3xl">
          <p className="text-[17px] leading-relaxed text-site-text">{d.intro}</p>
          {d.sections.map((s, i) => (
            <div key={i} className="mt-8">
              {s.heading && <h2 className="mb-3 font-display text-2xl font-extrabold text-site-ink">{s.heading}</h2>}
              {s.paras?.map((p) => <p key={p.slice(0, 50)} className="mt-3 leading-relaxed text-site-text"><Rich text={p} /></p>)}
              {s.list && (
                <ul className="mt-3 list-disc space-y-2 pl-6 text-site-text marker:text-site-green">
                  {s.list.map((l) => <li key={l.slice(0, 50)} className="leading-relaxed"><Rich text={l} /></li>)}
                </ul>
              )}
            </div>
          ))}
          <div className="mt-10 rounded-2xl bg-site-mist p-6 text-site-text">
            <h2 className="font-display text-xl font-extrabold text-site-ink">Contact us</h2>
            <p className="mt-2">{company.name}<br />{addressLine}<br />Phone: {company.phoneDisplay}<br />Email: <a href={`mailto:${company.email}`} className="text-site-green underline">{company.email}</a></p>
          </div>
          <p className="mt-8 text-sm">See also: <Link href={other.path} className="font-bold text-site-green underline">{other.title}</Link></p>
        </Container>
      </section>
    </>
  );
}
