"use client";

import { useEffect, useState } from "react";
import { Eye } from "lucide-react";

/** Shown only while previewing the website on a non-public host (see src/middleware.ts). */
export function PreviewBanner() {
  const [show, setShow] = useState(false);
  useEffect(() => setShow(document.cookie.split("; ").includes("ss_site_preview=1")), []);
  if (!show) return null;
  return (
    <div className="fixed right-3 top-[116px] z-[52] flex items-center gap-2 rounded-full bg-amber-400 px-3 py-1.5 text-xs font-semibold text-amber-950 shadow-lg md:bottom-4 md:left-4 md:right-auto md:top-auto md:gap-3 md:px-4 md:py-2 md:text-sm">
      <Eye className="size-4" aria-hidden /> Preview<span className="hidden md:inline"> · hidden from Google</span>
      {/* A full page load, so the middleware can clear the preview cookie. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/site/exit" className="rounded-full bg-amber-950/10 px-2.5 py-0.5 hover:bg-amber-950/20">Exit</a>
    </div>
  );
}
