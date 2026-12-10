"use client";

import { useEffect, useState } from "react";
import { Eye } from "lucide-react";

/** Shown only while previewing the website on a non-public host (see src/middleware.ts). */
export function PreviewBanner() {
  const [show, setShow] = useState(false);
  useEffect(() => setShow(document.cookie.split("; ").includes("ss_site_preview=1")), []);
  if (!show) return null;
  return (
    <div className="fixed bottom-[96px] left-4 md:bottom-4 z-[52] flex max-w-[calc(100vw-7rem)] items-center gap-3 rounded-full bg-amber-400 px-4 py-2 text-sm font-semibold text-amber-950 shadow-lg">
      <Eye className="size-4" aria-hidden /> Website preview · hidden from Google
      {/* A full page load, so the middleware can clear the preview cookie. */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/site/exit" className="rounded-full bg-amber-950/10 px-2.5 py-0.5 hover:bg-amber-950/20">Exit</a>
    </div>
  );
}
