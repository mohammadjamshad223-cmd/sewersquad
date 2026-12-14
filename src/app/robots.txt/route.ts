import type { NextRequest } from "next/server";
import { SITE_URL } from "@/site/config";

const SITE_HOSTS = (process.env.SITE_HOSTS ?? "www.sewersquadservices.com").split(",").map((h) => h.trim().toLowerCase());

/** The website is open to search engines; the portal (and website previews) are not. */
export function GET(req: NextRequest) {
  const host = (req.headers.get("host") ?? "").split(":")[0]!.toLowerCase();
  const body = SITE_HOSTS.includes(host)
    ? `User-agent: *\nAllow: /\nDisallow: /api/\n\nSitemap: ${SITE_URL}/sitemap.xml\n`
    : "User-agent: *\nDisallow: /\n";
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600, s-maxage=3600" } });
}
