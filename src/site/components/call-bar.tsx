import Link from "next/link";
import { FileText, MessageSquareText, Phone } from "lucide-react";
import { company, smsHref, telHref } from "@/site/config";

/** Always-visible bar on phones: one tap to call, text or request a quote. */
export function MobileCallBar() {
  return (
    <div className="fixed inset-x-0 bottom-0 z-50 grid grid-cols-3 gap-2 border-t border-site-line bg-white/95 px-3 pb-[max(0.625rem,env(safe-area-inset-bottom))] pt-2.5 shadow-[0_-8px_24px_-12px_rgba(0,29,63,0.35)] backdrop-blur md:hidden print:hidden">
      <a href={telHref} className="flex items-center justify-center gap-2 rounded-xl bg-site-lime py-3 text-[15px] font-extrabold text-site-deep active:bg-site-lime-hover" aria-label={`Call now ${company.phoneDisplay}`}>
        <Phone className="size-5" aria-hidden /> Call Now
      </a>
      <a href={smsHref} className="flex items-center justify-center gap-2 rounded-xl bg-site-lime py-3 text-[15px] font-extrabold text-site-deep active:bg-site-lime-hover" aria-label={`Text us at ${company.phoneDisplay}`}>
        <MessageSquareText className="size-5" aria-hidden /> Text Now
      </a>
      <Link href="/contact" className="flex items-center justify-center gap-2 rounded-xl bg-site-navy py-3 text-[15px] font-bold text-white active:bg-site-deep">
        <FileText className="size-4" aria-hidden /> Quote
      </Link>
    </div>
  );
}
