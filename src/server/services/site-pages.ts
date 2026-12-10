import "server-only";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { Prisma, SitePage } from "@prisma/client";
import { prisma } from "../db";
import { audit } from "../audit";
import { badRequest, conflict, notFound } from "../errors";
import { assertStaffActor } from "../authz/check";
import type { Actor } from "../auth/session";
import type { Block, Faq } from "@/site/content";
import { resources } from "@/site/content";

/**
 * Website pages added from the admin or by SEO bots through the API. They live at
 * /resources/<slug>, use the guide layout, and appear in the sitemap and the guides list.
 */

/** Photos a page can use as its header image (all on the website already). */
export const SITE_PAGE_IMAGES = [
  "/jobs/team-and-fleet.webp",
  "/jobs/hose-into-interceptor.webp",
  "/jobs/interceptor-pump-topdown.webp",
  "/jobs/open-trap-lid-off.webp",
  "/jobs/scraping-open-trap.webp",
  "/jobs/grease-trap-interior-detail.webp",
  "/jobs/hose-across-lot.webp",
  "/jobs/night-emergency-service.webp",
  "/svc_grease_trap_hero.webp",
  "/svc_grit_trap_hero.webp",
  "/svc_lint_trap_hero.webp",
  "/svc_septic_hero.webp",
  "/svc_hydro_jetting_hero.webp",
  "/svc_maintenance_hero.webp",
  "/svc_pipe_camera_hero.webp",
] as const;
export const DEFAULT_SITE_PAGE_IMAGE = "/jobs/team-and-fleet.webp";

const RESERVED = new Set(resources.map((r) => r.slug));
export const slugify = (s: string) => s.toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_]+/g, "-").replace(/-+/g, "-").slice(0, 90).replace(/-$/, "");

const faq = z.object({ q: z.string().trim().min(3).max(300), a: z.string().trim().min(3).max(3000) });

export const sitePageInput = z.object({
  title: z.string().trim().min(5, "Give the page a headline.").max(140),
  slug: z.string().trim().max(90).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use lowercase words joined by dashes, e.g. grease-trap-cleaning-bellaire.").optional(),
  meta_title: z.string().trim().max(70, "Keep the Google title under 70 characters.").optional(),
  meta_description: z.string().trim().min(50, "Write a Google description of at least 50 characters.").max(170, "Keep the Google description under 170 characters."),
  body: z.string().trim().min(200, "The page needs at least a few paragraphs.").max(60_000),
  faqs: z.array(faq).max(15).optional(),
  hero_image: z.enum(SITE_PAGE_IMAGES).optional(),
  cta: z.string().trim().max(300).optional(),
  published: z.boolean().optional(),
}).strict();
export const sitePageUpdate = sitePageInput.partial().strict();
export type SitePageInput = z.infer<typeof sitePageInput>;

/**
 * Simple Markdown to page sections: "## " / "### " headings, "- " / "* " / "1. " lists, and
 * paragraphs separated by blank lines. [label](/path) links are kept; other markup is dropped.
 */
export function markdownToBlocks(md: string): Block[] {
  const blocks: Block[] = [];
  let para: string[] = [];
  let list: string[] = [];
  const clean = (t: string) => t.replace(/\*\*([^*]+)\*\*|__([^_]+)__/g, "$1$2").replace(/<[^>]+>/g, "").trim();
  const flushPara = () => { if (para.length) blocks.push({ type: "para", text: clean(para.join(" ")) }); para = []; };
  const flushList = () => { if (list.length) blocks.push({ type: "list", items: list }); list = []; };
  for (const raw of md.replace(/\r\n?/g, "\n").split("\n")) {
    const line = raw.trim();
    const h = /^#{1,4}\s+(.+)$/.exec(line);
    const li = /^(?:[-*•]|\d+[.)])\s+(.+)$/.exec(line);
    if (!line) { flushPara(); flushList(); continue; }
    if (h) { flushPara(); flushList(); blocks.push({ type: "heading", text: clean(h[1]!) }); continue; }
    if (li) { flushPara(); list.push(clean(li[1]!)); continue; }
    flushList();
    para.push(line);
  }
  flushPara();
  flushList();
  return blocks.filter((b) => (b.type === "list" ? b.items.length : b.text));
}

export type PublicSitePage = { slug: string; title: string; metaTitle: string; metaDescription: string; blocks: Block[]; faqs: Faq[]; heroImage: string; cta: string | null; updatedAt: Date };

const toPublic = (p: SitePage): PublicSitePage => ({
  slug: p.slug,
  title: p.title,
  metaTitle: p.metaTitle || `${p.title} | Sewer Squad`,
  metaDescription: p.metaDescription,
  blocks: markdownToBlocks(p.body),
  faqs: (p.faqs as Faq[] | null) ?? [],
  heroImage: p.heroImage || DEFAULT_SITE_PAGE_IMAGE,
  cta: p.cta,
  updatedAt: p.updatedAt,
});

/** A published page for the website, or null. Never throws (the website must render even if the database is down). */
export async function publishedSitePage(slug: string) {
  try {
    const p = await prisma.sitePage.findFirst({ where: { slug, published: true } });
    return p ? toPublic(p) : null;
  } catch {
    return null;
  }
}

export async function publishedSitePages() {
  try {
    return (await prisma.sitePage.findMany({ where: { published: true }, orderBy: { publishedAt: "desc" } })).map(toPublic);
  } catch {
    return [];
  }
}

function refresh(slug: string) {
  for (const path of [`/site/resources/${slug}`, "/site/resources", "/sitemap.xml"]) {
    try {
      revalidatePath(path);
    } catch {
      /* outside a request (tests, scripts): nothing cached to refresh */
    }
  }
}

function data(input: Partial<SitePageInput>): Omit<Prisma.SitePageUncheckedUpdateInput, "slug"> {
  return {
    ...(input.title !== undefined && { title: input.title }),
    ...(input.meta_title !== undefined && { metaTitle: input.meta_title || null }),
    ...(input.meta_description !== undefined && { metaDescription: input.meta_description }),
    ...(input.body !== undefined && { body: input.body }),
    ...(input.faqs !== undefined && { faqs: input.faqs }),
    ...(input.hero_image !== undefined && { heroImage: input.hero_image }),
    ...(input.cta !== undefined && { cta: input.cta || null }),
  };
}

export async function createSitePage(actor: Actor, input: SitePageInput, source: "api" | "admin") {
  assertStaffActor(actor, "website.publish");
  const slug = input.slug || slugify(input.title);
  if (!slug) throw badRequest("Give the page a slug.");
  if (RESERVED.has(slug)) throw conflict(`/resources/${slug} is one of the built-in guides. Pick another slug.`);
  if (await prisma.sitePage.findUnique({ where: { slug } })) throw conflict(`A page at /resources/${slug} already exists. Update it instead, or pick another slug.`);
  const published = input.published ?? true;
  const page = await prisma.$transaction(async (tx) => {
    const p = await tx.sitePage.create({
      data: { ...(data(input) as Prisma.SitePageUncheckedCreateInput), slug, title: input.title, metaDescription: input.meta_description, body: input.body, published, publishedAt: published ? new Date() : null, source, createdById: actor.userId, updatedById: actor.userId },
    });
    await audit(tx, { actorId: actor.userId, action: "site_page.create", entityType: "SitePage", entityId: p.id, after: { slug, title: p.title, published, source } });
    return p;
  });
  refresh(slug);
  return page;
}

export async function updateSitePage(actor: Actor, where: { slug: string } | { id: string }, input: Partial<SitePageInput>) {
  assertStaffActor(actor, "website.publish");
  const existing = await prisma.sitePage.findUnique({ where });
  if (!existing) throw notFound("No website page with that id.");
  const slug = existing.slug;
  const newSlug = input.slug && input.slug !== slug ? input.slug : null;
  if (newSlug && (RESERVED.has(newSlug) || (await prisma.sitePage.findUnique({ where: { slug: newSlug } })))) throw conflict(`/resources/${newSlug} is already taken.`);
  const publishing = input.published === true && !existing.published;
  const page = await prisma.$transaction(async (tx) => {
    const p = await tx.sitePage.update({
      where: { id: existing.id },
      data: { ...data(input), ...(newSlug && { slug: newSlug }), ...(input.published !== undefined && { published: input.published }), ...(publishing && { publishedAt: new Date() }), updatedById: actor.userId },
    });
    await audit(tx, { actorId: actor.userId, action: "site_page.update", entityType: "SitePage", entityId: p.id, before: { slug, published: existing.published }, after: { slug: p.slug, published: p.published, fields: Object.keys(input) } });
    return p;
  });
  refresh(slug);
  if (newSlug) refresh(newSlug);
  return page;
}

export async function deleteSitePage(actor: Actor, where: { slug: string } | { id: string }) {
  assertStaffActor(actor, "website.publish");
  const existing = await prisma.sitePage.findUnique({ where });
  if (!existing) throw notFound("No website page with that id.");
  const slug = existing.slug;
  await prisma.$transaction(async (tx) => {
    await tx.sitePage.delete({ where: { id: existing.id } });
    await audit(tx, { actorId: actor.userId, action: "site_page.delete", entityType: "SitePage", entityId: existing.id, before: { slug, title: existing.title } });
  });
  refresh(slug);
}

/** API shape: snake_case, with the live URL. */
export const sitePageJson = (p: SitePage) => ({
  id: p.id,
  slug: p.slug,
  url: `https://www.sewersquadservices.com/resources/${p.slug}`,
  title: p.title,
  meta_title: p.metaTitle,
  meta_description: p.metaDescription,
  published: p.published,
  published_at: p.publishedAt?.toISOString() ?? null,
  updated_at: p.updatedAt.toISOString(),
  source: p.source,
});
