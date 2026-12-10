import { Clock } from "lucide-react";
import { QuoteForm } from "./quote-form";
import { company } from "@/site/config";
import { serviceOptions } from "@/site/content";

/** Sticky "free quote" card used beside long-form pages. */
export function SideQuote({ location, defaultService, title = "Get a free quote" }: { location: string; defaultService?: string; title?: string }) {
  return (
    <aside className="lg:sticky lg:top-24">
      <div className="rounded-3xl border border-site-line bg-white p-6 shadow-[0_24px_60px_-30px_rgba(0,29,63,0.45)]">
        <h2 className="font-display text-2xl font-extrabold text-site-ink">{title}</h2>
        <p className="mb-5 mt-1 flex items-center gap-2 text-sm text-site-text"><Clock className="size-4 text-site-green" aria-hidden /> We answer 24/7 · {company.firstServiceOffer} for new customers</p>
        <QuoteForm location={location} services={serviceOptions} defaultService={defaultService} />
      </div>
    </aside>
  );
}
