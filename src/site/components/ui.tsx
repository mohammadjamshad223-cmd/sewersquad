import Link from "next/link";
import { ArrowRight, Check, ChevronDown, Phone, CalendarCheck, MessageSquareText } from "lucide-react";
import { cn } from "@/lib/utils";
import { company, telHref, smsHref, abs } from "@/site/config";
import type { Faq } from "@/site/content";

export function Container({ className, children }: { className?: string; children: React.ReactNode }) {
  return <div className={cn("mx-auto w-full max-w-[1200px] px-4 sm:px-6", className)}>{children}</div>;
}

type BtnProps = { href: string; className?: string; children: React.ReactNode; variant?: "lime" | "outline" | "outline-light" | "navy" | "white" };
const btnStyles: Record<NonNullable<BtnProps["variant"]>, string> = {
  lime: "bg-site-lime text-site-deep hover:bg-site-lime-hover shadow-[0_6px_20px_-8px_rgba(125,194,66,0.9)]",
  navy: "bg-site-navy text-white hover:bg-site-deep",
  white: "bg-white text-site-navy hover:bg-site-mist",
  outline: "border-2 border-site-navy text-site-navy hover:bg-site-navy hover:text-white",
  "outline-light": "border border-white/40 text-white hover:bg-white/10",
};
export function Btn({ href, className, children, variant = "lime" }: BtnProps) {
  const cls = cn(
    "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-xl px-5 py-3 text-[15px] font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-site-lime focus-visible:ring-offset-2",
    btnStyles[variant],
    className,
  );
  if (/^(https?:|tel:|mailto:)/.test(href)) return <a href={href} className={cls}>{children}</a>;
  return <Link href={href} className={cls}>{children}</Link>;
}

export function CallBtn({ variant = "lime", className, label }: { variant?: BtnProps["variant"]; className?: string; label?: string }) {
  return (
    <Btn href={telHref} variant={variant} className={className}>
      <Phone className="size-4" aria-hidden /> {label ?? `Call ${company.phoneDisplay}`}
    </Btn>
  );
}

export function TextBtn({ variant = "navy", className, label = "Text Us" }: { variant?: BtnProps["variant"]; className?: string; label?: string }) {
  return (
    <Btn href={smsHref} variant={variant} className={className}>
      <MessageSquareText className="size-4" aria-hidden /> {label}
    </Btn>
  );
}

export function RequestBtn({ variant = "lime", className, label = "Request Service" }: { variant?: BtnProps["variant"]; className?: string; label?: string }) {
  return (
    <Btn href="/contact" variant={variant} className={className}>
      <CalendarCheck className="size-4" aria-hidden /> {label} <ArrowRight className="size-4" aria-hidden />
    </Btn>
  );
}

export function Kicker({ children, className }: { children: React.ReactNode; className?: string }) {
  return <p className={cn("text-xs font-extrabold uppercase tracking-[0.22em] text-site-green", className)}>{children}</p>;
}

export function SectionHead({ kicker, title, sub, center, className, as: H = "h2" }: { kicker?: string; title: React.ReactNode; sub?: React.ReactNode; center?: boolean; className?: string; as?: "h1" | "h2" }) {
  return (
    <div className={cn(center && "mx-auto max-w-2xl text-center", className)}>
      {kicker && <Kicker className="mb-2">{kicker}</Kicker>}
      <H className="font-display text-3xl font-extrabold tracking-tight text-site-ink sm:text-4xl">{title}</H>
      {sub && <p className="mt-3 text-base leading-relaxed text-site-text sm:text-lg">{sub}</p>}
    </div>
  );
}

/** Copy can contain [label](https://url) links (official city and county documents). */
export function Rich({ text }: { text: string }) {
  const parts: React.ReactNode[] = [];
  const re = /\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    const href = m[2]!;
    const external = /^(https?:|tel:|sms:|mailto:)/i.test(href);
    // Only site paths and ordinary web, phone, text and email links; anything else stays plain text.
    if (!external && !(href.startsWith("/") && !href.startsWith("//"))) {
      parts.push(m[1]);
      last = m.index + m[0].length;
      continue;
    }
    parts.push(
      external ? (
        <a key={m.index} href={href} {...(/^https?:/i.test(href) ? { target: "_blank", rel: "noopener" } : {})} className="font-semibold text-site-green underline underline-offset-2 hover:text-site-navy">{m[1]}</a>
      ) : (
        <Link key={m.index} href={href} className="font-semibold text-site-green underline underline-offset-2 hover:text-site-navy">{m[1]}</Link>
      ),
    );
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return <>{parts}</>;
}

export function CheckList({ items, className, dark }: { items: string[]; className?: string; dark?: boolean }) {
  return (
    <ul className={cn("grid gap-3", className)}>
      {items.map((t) => (
        <li key={t} className="flex gap-3">
          <span className={cn("mt-0.5 grid size-6 shrink-0 place-items-center rounded-full", dark ? "bg-site-lime/20 text-site-lime" : "bg-site-mint text-site-green")}>
            <Check className="size-3.5" strokeWidth={3} aria-hidden />
          </span>
          <span className={cn("leading-relaxed", dark ? "text-white/85" : "text-site-text")}><Rich text={t} /></span>
        </li>
      ))}
    </ul>
  );
}

export function FaqList({ faqs }: { faqs: Faq[] }) {
  return (
    <div className="divide-y divide-site-line overflow-hidden rounded-2xl border border-site-line bg-white">
      {faqs.map((f) => (
        <details key={f.q} className="group">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 font-display text-[17px] font-bold text-site-ink hover:bg-site-mist [&::-webkit-details-marker]:hidden">
            {f.q}
            <ChevronDown className="size-5 shrink-0 text-site-green transition-transform group-open:rotate-180" aria-hidden />
          </summary>
          <p className="px-5 pb-5 leading-relaxed text-site-text"><Rich text={f.a} /></p>
        </details>
      ))}
    </div>
  );
}

export function Breadcrumbs({ items, light }: { items: { name: string; path: string }[]; light?: boolean }) {
  return (
    <nav aria-label="Breadcrumb" className={cn("mb-5 text-sm", light ? "text-white/70" : "text-site-text")}>
      <ol className="flex flex-wrap items-center gap-1.5">
        {items.map((c, i) => (
          <li key={c.path} className="flex items-center gap-1.5">
            {i > 0 && <span aria-hidden>/</span>}
            {i === items.length - 1 ? (
              <span aria-current="page" className={light ? "text-white" : "text-site-ink"}>{c.name}</span>
            ) : (
              <Link href={c.path} className="hover:underline">{c.name}</Link>
            )}
          </li>
        ))}
      </ol>
    </nav>
  );
}

export function JsonLd({ data }: { data: (object | null | undefined)[] }) {
  return (
    <>
      {data.filter(Boolean).map((d, i) => (
        <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(d).replace(/</g, "\\u003c") }} />
      ))}
    </>
  );
}

export { abs };
