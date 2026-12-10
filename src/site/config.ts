/**
 * Public website (www.sewersquadservices.com). Served by this same app: the middleware rewrites
 * requests on the website host to /site/*. Everything here is public marketing content.
 */
export const SITE_URL = "https://www.sewersquadservices.com";
export const PORTAL_URL = "https://portal.sewersquadservices.com";
export const PORTAL_LOGIN = `${PORTAL_URL}/login`;

export const company = {
  name: "Sewer Squad Services",
  short: "Sewer Squad",
  phoneDisplay: "(346) 244-5579",
  phoneTel: "+13462445579",
  phoneSchema: "+1-346-244-5579",
  email: "sales@sewersquadservices.com",
  address: { street: "5718 Westheimer Rd", city: "Houston", region: "TX", postalCode: "77057", country: "US" },
  geo: { lat: 29.73841, lng: -95.47888 },
  /** Center and radius of the service area used in structured data. */
  serviceArea: { lat: 29.7604, lng: -95.3698, radiusMeters: 90_000 },
  reviewUrl: "https://g.page/r/CWC6rLXEdBZ4EBM/review",
  mapsUrl: "https://www.google.com/maps?cid=9832289865490295670",
  gtmId: "GTM-KNCZXM7T",
  googleSiteVerification: "7XgjCJd27tm7CuriQTC9-7WijnIyYzxVt0q1Fk08RU8",
  permits: { tceq: "26967", houstonTransporter: "2164" },
  firstServiceOffer: "25% off your first service",
  legalUpdated: "November 4, 2026",
} as const;

export const telHref = `tel:${company.phoneTel}`;
/** The office number takes texts too. The "?&body=" form prefills the message on both iPhone and Android. */
export const smsHref = `sms:${company.phoneTel}?&body=${encodeURIComponent("Hi Sewer Squad! I have a question about service: ")}`;
export const addressLine = `${company.address.street}, ${company.address.city}, ${company.address.region} ${company.address.postalCode}`;
export const directionsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${company.name}, ${addressLine}`)}`;
export const abs = (path: string) => (path.startsWith("http") ? path : `${SITE_URL}${path === "/" ? "" : path}`);
