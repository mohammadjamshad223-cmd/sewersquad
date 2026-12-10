/**
 * Website copy, carried over word for word from the previous sewersquadservices.com build so
 * every page keeps the text Google already ranks. Edit the JSON files to change page copy.
 */
import servicesJson from "./services.json";
import cityServicesJson from "./city-services.json";
import industriesJson from "./industries.json";
import citiesJson from "./cities.json";
import resourcesJson from "./resources.json";
import adsJson from "./ads.json";
import testimonialsJson from "./testimonials.json";
import socialsJson from "./socials.json";
import legalJson from "./legal.json";
import hubsJson from "./hubs.json";
import contactFaqsJson from "./contact-faqs.json";
import whoWeServeJson from "./who-we-serve.json";
import servicesOverviewJson from "./services-overview.json";
import homeWhyJson from "./home-why.json";
import homeProcessJson from "./home-process.json";
import homeDocsJson from "./home-docs.json";
import whoWeServeValuesJson from "./who-we-serve-values.json";

export type Faq = { q: string; a: string };
export type Step = { step: string; title: string; desc: string };
export type RelatedItem = { to: string; k: string; t: string; d: string };
export type Block = { type: "para" | "heading"; text: string } | { type: "list"; items: string[] };

export type ServicePage = {
  slug: string;
  title: string;
  metaTitle: string;
  metaDesc: string;
  heroImg: string;
  heroAlt?: string;
  heroHeadline: string;
  heroSub: string;
  badges: string[];
  intro: string[];
  includedTitle: string;
  included: string[];
  whyTitle?: string;
  whyMatters: string[];
  whoNeeds: { type: string; desc: string }[];
  process: Step[];
  faqs: Faq[];
  figure?: { src: string; w: number; h: number; alt: string; cap: string };
  related?: { kicker: string; title: string; items: RelatedItem[] };
  ctaHeadline: string;
  ctaSub: string;
  ctaBtn: string;
  ctaFoot?: string[];
  /** City pump-out pages (Katy, Sugar Land, Pasadena). */
  city?: string;
  back?: { to: string; label: string };
  crumbs?: { name: string; path: string }[];
};

export type Industry = {
  slug: string;
  name: string;
  metaTitle: string;
  metaDesc: string;
  h1: string;
  heroImg: string;
  ctaImg: string;
  gallery: string[];
  blocks: Block[];
  cta: string;
};

export type City = {
  slug: string;
  city: string;
  metaTitle: string;
  metaDesc: string;
  h1: string;
  heroImg: string;
  intro: string;
  cityPage?: { to: string; title: string; desc: string };
};

export type Resource = {
  slug: string;
  name: string;
  metaTitle: string;
  metaDesc: string;
  h1: string;
  heroImg: string;
  blocks: Block[];
  faqs: Faq[];
  cta: string;
};

export type AdLanding = {
  slug: string;
  name: string;
  short: string;
  metaTitle: string;
  metaDesc: string;
  eyebrow: string;
  h1: string;
  sub: string;
  heroImg: string;
  heroBullets: string[];
  formTitle: string;
  formSub: string;
  galleryTitle: string;
  gallerySub: string;
  gallery: { src: string; alt: string; caption?: string }[];
  benefitsImg: string;
  benefitsImgTitle: string;
  benefitsImgText: string;
  benefitsTitle: string;
  benefitsSub: string;
  benefits: { title: string; desc: string }[];
  offeringsTitle: string;
  offeringsSub: string;
  offerings: { title: string; desc: string }[];
  midCta: { title?: string; sub?: string; [k: string]: unknown } | string;
  finalTitle: string;
  finalSub: string;
};

export type LegalDoc = {
  path: string;
  title: string;
  metaTitle: string;
  metaDesc: string;
  intro: string;
  sections: { heading?: string; paras?: string[]; list?: string[] }[];
};

export type Hub = { kicker: string; title: string; metaTitle: string; metaDesc: string; lead: string; heroImg: string };

export const services = servicesJson as ServicePage[];
export const cityServices = cityServicesJson as ServicePage[];
export const allServicePages = [...services, ...cityServices];
export const industries = industriesJson as Industry[];
export const cities = citiesJson as City[];
export const resources = resourcesJson as Resource[];
export const ads = adsJson as unknown as AdLanding[];
export const testimonials = (testimonialsJson as { initials: string; quote: string; name: string; detail: string }[][])
  .flat()
  .map((t) => ({ ...t, quote: t.quote.replace(/^"|"$/g, "") }));
export const socials = socialsJson as { label: string; url: string }[];
export const legal = legalJson as Record<"privacy" | "terms", LegalDoc>;
export const hubs = hubsJson as unknown as Record<"service-areas" | "resources", Hub>;
export const contactFaqs = contactFaqsJson as Faq[];
export const whoWeServe = whoWeServeJson as { id: string; href: string; title: string; image: string; desc: string; services: string[] }[];
export const servicesOverview = servicesOverviewJson as { id: string; slug: string; title: string; meta: string; img: string; description: string; bullets: string[] }[];
export const homeWhy = homeWhyJson as { title: string; desc: string }[];
export const homeProcess = homeProcessJson as { number: string; title: string; desc: string }[];
export const whoWeServeValues = whoWeServeValuesJson as { title: string; desc: string }[];
export const homeDocs = homeDocsJson as { badge: string; index: string; title: string; text: string; list: string[] }[];

/** Service names offered in the quote form, in the same order as before. */
export const serviceOptions = [...services.map((s) => s.title), "Other / Not Sure"];

export const findService = (slug: string) => allServicePages.find((s) => s.slug === slug);
export const findIndustry = (slug: string) => industries.find((s) => s.slug === slug);
export const findCity = (slug: string) => cities.find((s) => s.slug === slug);
export const findResource = (slug: string) => resources.find((s) => s.slug === slug);
export const findAd = (slug: string) => ads.find((s) => s.slug === slug);
