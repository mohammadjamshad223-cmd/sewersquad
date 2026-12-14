import type { NextRequest } from "next/server";
import { sitemapXml } from "@/site/sitemap";
import { publishedSitePages } from "@/server/services/site-pages";

const SITE_HOSTS = (process.env.SITE_HOSTS ?? "www.sewersquadservices.com").split(",").map((h) => h.trim().toLowerCase());
/** Bump when page copy changes meaningfully, so search engines recrawl. */
const LAST_MODIFIED = "2026-12-10";

export async function GET(req: NextRequest) {
  const host = (req.headers.get("host") ?? "").split(":")[0]!.toLowerCase();
  if (!SITE_HOSTS.includes(host)) return new Response("Not found", { status: 404 });
  const added = (await publishedSitePages()).map((p) => ({ path: `/resources/${p.slug}`, changefreq: "monthly" as const, priority: 0.6, lastmod: p.updatedAt.toISOString().slice(0, 10) }));
  return new Response(sitemapXml(LAST_MODIFIED, added), { headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "public, max-age=3600, s-maxage=3600" } });
}
