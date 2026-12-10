import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { CheckList, Rich } from "./ui";
import type { Block, RelatedItem } from "@/site/content";

/** Long-form copy blocks (industry pages and guides). */
export function Blocks({ blocks }: { blocks: Block[] }) {
  return (
    <div className="grid gap-5">
      {blocks.map((b, i) =>
        b.type === "heading" ? (
          <h2 key={i} className="mt-4 font-display text-2xl font-extrabold tracking-tight text-site-ink sm:text-3xl">{b.text}</h2>
        ) : b.type === "list" ? (
          <CheckList key={i} items={b.items} />
        ) : (
          <p key={i} className="text-[17px] leading-relaxed text-site-text"><Rich text={b.text} /></p>
        ),
      )}
    </div>
  );
}

export function RelatedLinks({ title, kicker, items }: { title: string; kicker?: string; items: RelatedItem[] }) {
  return (
    <div>
      {kicker && <p className="mb-2 text-xs font-extrabold uppercase tracking-[0.22em] text-site-green">{kicker}</p>}
      <h2 className="font-display text-2xl font-extrabold text-site-ink sm:text-3xl">{title}</h2>
      <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((it) => (
          <Link key={it.to} href={it.to} className="group flex flex-col rounded-2xl border border-site-line bg-white p-5 transition hover:-translate-y-0.5 hover:border-site-lime">
            <span className="text-xs font-bold uppercase tracking-wider text-site-green">{it.k}</span>
            <span className="mt-1 font-display text-lg font-extrabold text-site-ink">{it.t}</span>
            <span className="mt-1 text-sm text-site-text">{it.d}</span>
            <ArrowRight className="mt-3 size-4 text-site-green transition-transform group-hover:translate-x-1" aria-hidden />
          </Link>
        ))}
      </div>
    </div>
  );
}
