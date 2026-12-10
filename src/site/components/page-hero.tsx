import Image from "next/image";
import { CheckCircle2 } from "lucide-react";
import { Breadcrumbs, CallBtn, TextBtn, Container, RequestBtn } from "./ui";

/** Header band for inner pages: navy with the page photo fading in from the right. */
export function PageHero({
  kicker, title, sub, image, imageAlt = "", crumbs, badges, actions = true, children,
}: {
  kicker?: string;
  title: string;
  sub?: React.ReactNode;
  image?: string;
  imageAlt?: string;
  crumbs?: { name: string; path: string }[];
  badges?: string[];
  actions?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <section className="relative overflow-hidden bg-site-deep text-white">
      {image && (
        <div className="absolute inset-y-0 right-0 w-full lg:w-[58%]">
          <Image src={image} alt={imageAlt} fill priority sizes="(min-width: 1024px) 58vw, 100vw" className="object-cover" />
          <div aria-hidden className="absolute inset-0 bg-gradient-to-r from-site-deep via-site-deep/85 to-site-deep/30 lg:via-site-deep/60" />
        </div>
      )}
      <div aria-hidden className="absolute -left-24 bottom-0 size-80 rounded-full bg-site-lime/10 blur-3xl" />
      <Container className="relative py-12 sm:py-16 lg:py-20">
        <div className="max-w-2xl">
          {crumbs && <Breadcrumbs items={crumbs} light />}
          {kicker && <p className="mb-3 text-xs font-extrabold uppercase tracking-[0.22em] text-site-lime">{kicker}</p>}
          <h1 className="font-display text-4xl font-black leading-[1.05] tracking-tight sm:text-5xl">{title}</h1>
          {sub && <div className="mt-5 text-lg leading-relaxed text-white/85">{sub}</div>}
          {badges && badges.length > 0 && (
            <ul className="mt-6 flex flex-wrap gap-2">
              {badges.map((b) => (
                <li key={b} className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-sm font-semibold ring-1 ring-white/15">
                  <CheckCircle2 className="size-4 text-site-lime" aria-hidden /> {b}
                </li>
              ))}
            </ul>
          )}
          {actions && (
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <CallBtn />
              <TextBtn variant="outline-light" />
              <RequestBtn variant="white" />
            </div>
          )}
          {children}
        </div>
      </Container>
    </section>
  );
}
