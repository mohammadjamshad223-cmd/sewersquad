import type { Metadata } from "next";
import { SITE_URL, abs, company } from "./config";
import { socials, type Faq } from "./content";

/** Structured data, same shapes the previous site published (LocalBusiness, Service, FAQ, ...). */
const BUSINESS_ID = `${SITE_URL}/#business`;
const areaCircle = {
  "@type": "GeoCircle",
  geoMidpoint: { "@type": "GeoCoordinates", latitude: company.serviceArea.lat, longitude: company.serviceArea.lng },
  geoRadius: company.serviceArea.radiusMeters,
};

export function localBusiness() {
  return {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    "@id": BUSINESS_ID,
    name: company.name,
    url: SITE_URL,
    telephone: company.phoneSchema,
    email: company.email,
    image: `${SITE_URL}/jobs/team-and-fleet.webp`,
    logo: `${SITE_URL}/site/logo.webp`,
    description:
      "Commercial grease trap, grit trap and lint trap cleaning, hydro jetting and septic services across Greater Houston. Licensed disposal and full compliance documentation.",
    identifier: [
      { "@type": "PropertyValue", name: "TCEQ registration", value: company.permits.tceq },
      { "@type": "PropertyValue", name: "City of Houston transporter permit", value: company.permits.houstonTransporter },
    ],
    address: {
      "@type": "PostalAddress",
      streetAddress: company.address.street,
      addressLocality: company.address.city,
      addressRegion: company.address.region,
      postalCode: company.address.postalCode,
      addressCountry: company.address.country,
    },
    geo: { "@type": "GeoCoordinates", latitude: company.geo.lat, longitude: company.geo.lng },
    openingHoursSpecification: {
      "@type": "OpeningHoursSpecification",
      dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"],
      opens: "00:00",
      closes: "23:59",
    },
    sameAs: [company.mapsUrl, ...socials.map((s) => s.url)],
    areaServed: areaCircle,
  };
}

export function serviceSchema({ name, description, url, serviceType, city }: { name: string; description?: string; url: string; serviceType?: string; city?: string }) {
  return {
    "@context": "https://schema.org",
    "@type": "Service",
    name,
    url: abs(url),
    provider: { "@id": BUSINESS_ID },
    ...(description ? { description } : {}),
    ...(serviceType ? { serviceType } : {}),
    areaServed: city ? { "@type": "City", name: `${city}, TX` } : areaCircle,
  };
}

export function articleSchema({ headline, description, url, image }: { headline: string; description: string; url: string; image?: string }) {
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline,
    description,
    url: abs(url),
    ...(image ? { image: abs(image) } : {}),
    publisher: { "@id": BUSINESS_ID },
    inLanguage: "en-US",
  };
}

export function faqSchema(faqs?: Faq[]) {
  if (!faqs?.length) return null;
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a.replace(/\[([^\]]+)\]\([^)]+\)/g, "$1") } })),
  };
}

export function itemListSchema(name: string, items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name,
    itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, url: abs(it.path) })),
  };
}

export function breadcrumbSchema(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: abs(it.path) })),
  };
}

/** Page metadata: exact title (no portal suffix), canonical on the www domain, OG/Twitter cards. */
export function pageMeta({ title, description, path, image, noindex }: { title: string; description: string; path: string; image?: string; noindex?: boolean }): Metadata {
  const url = abs(path);
  const img = abs(image ?? "/site/og-image.jpg");
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    robots: noindex ? { index: false, follow: true } : { index: true, follow: true },
    openGraph: { type: "website", siteName: company.name, title, description, url, images: [{ url: img }], locale: "en_US" },
    twitter: { card: "summary_large_image", title, description, images: [img] },
  };
}
