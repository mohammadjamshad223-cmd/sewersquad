import { SITE_URL } from "./config";
import { cities, cityServices, industries, resources, services } from "./content";

type Entry = { path: string; changefreq: "weekly" | "monthly" | "yearly"; priority: number; lastmod?: string };

/** Every indexable website page, in the same order and with the same priorities as before. */
export function sitemapEntries(): Entry[] {
  return [
    { path: "/", changefreq: "weekly", priority: 1.0 },
    { path: "/services", changefreq: "weekly", priority: 0.9 },
    { path: "/who-we-serve", changefreq: "monthly", priority: 0.8 },
    { path: "/contact", changefreq: "monthly", priority: 0.7 },
    { path: "/service-areas", changefreq: "monthly", priority: 0.8 },
    { path: "/resources", changefreq: "monthly", priority: 0.7 },
    { path: "/client-portal", changefreq: "monthly", priority: 0.7 },
    { path: "/privacy-policy", changefreq: "yearly", priority: 0.3 },
    { path: "/terms", changefreq: "yearly", priority: 0.3 },
    ...[...services, ...cityServices].map((s) => ({ path: `/services/${s.slug}`, changefreq: "monthly" as const, priority: 0.8 })),
    ...industries.map((s) => ({ path: `/industries/${s.slug}`, changefreq: "monthly" as const, priority: 0.8 })),
    ...cities.map((s) => ({ path: `/service-areas/${s.slug}`, changefreq: "monthly" as const, priority: 0.7 })),
    ...resources.map((s) => ({ path: `/resources/${s.slug}`, changefreq: "monthly" as const, priority: 0.6 })),
  ];
}

/** extra: pages added from the admin or the API, each with its own last-changed date. */
export function sitemapXml(lastmod: string, extra: Entry[] = []) {
  const urls = [...sitemapEntries(), ...extra]
    .map((e) => `  <url>\n    <loc>${SITE_URL}${e.path}</loc>\n    <lastmod>${e.lastmod ?? lastmod}</lastmod>\n    <changefreq>${e.changefreq}</changefreq>\n    <priority>${e.priority.toFixed(1)}</priority>\n  </url>`)
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}
