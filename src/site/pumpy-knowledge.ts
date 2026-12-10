import { company, addressLine } from "./config";
import { cities, contactFaqs, industries, resources, services } from "./content";

const strip = (s: string) => s.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");

/**
 * What Pumpy knows on the public website: the site's own pages and FAQ answers, so replies stay
 * grounded in what the company already publishes. Built once from the website content.
 */
export const WEBSITE_KNOWLEDGE = `
## Company
${company.name}, ${addressLine}. Phone ${company.phoneDisplay} (24/7). Email ${company.email}.
Licensed liquid waste transporter: TCEQ #${company.permits.tceq}, City of Houston transporter #${company.permits.houstonTransporter}.
New customers: ${company.firstServiceOffer}.
Existing customers can sign in to the Client Portal at https://portal.sewersquadservices.com/login to see services, invoices and documents.

## Website pages (link with these paths)
- Request a quote / contact: /contact
- Client portal (free with service; manifests saved automatically): /client-portal
- All services: /services
${services.map((s) => `- ${s.title}: /services/${s.slug}`).join("\n")}
- Who we serve: /who-we-serve
${industries.map((i) => `- ${i.name}: /industries/${i.slug}`).join("\n")}
- Service areas: /service-areas (${cities.map((c) => c.city).join(", ")})
- Compliance guides: /resources
${resources.map((r) => `- ${r.name}: /resources/${r.slug}`).join("\n")}

## Who we serve (from the website pages)
${industries.map((i) => `### ${i.name} (/industries/${i.slug})\n${i.metaDesc}`).join("\n\n")}

## Compliance guides (published on the website)
${resources
  .map((r) => `### ${r.h1}\n${r.blocks.map((b) => (b.type === "list" ? b.items.map((i) => `- ${strip(i)}`).join("\n") : b.type === "heading" ? `#### ${strip(b.text)}` : strip(b.text))).join("\n")}`)
  .join("\n\n")}

## Published answers
${[...services.flatMap((s) => s.faqs), ...resources.flatMap((r) => r.faqs), ...contactFaqs]
  .map((f) => `Q: ${strip(f.q)}\nA: ${strip(f.a)}`)
  .join("\n\n")}
`.trim();
