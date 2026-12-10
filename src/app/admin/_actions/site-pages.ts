"use server";

import { assertStaff } from "@/server/authz/guards";
import { runAction } from "@/server/action";
import { isUuid } from "@/server/params";
import { badRequest } from "@/server/errors";
import { createSitePage, deleteSitePage, sitePageInput, updateSitePage } from "@/server/services/site-pages";

/** "Q: question" / "A: answer" pairs, separated by blank lines. */
function parseFaqs(text: string) {
  const out: { q: string; a: string }[] = [];
  for (const chunk of text.replace(/\r\n?/g, "\n").split(/\n\s*\n/)) {
    const m = /^\s*Q:\s*([\s\S]+?)\n\s*A:\s*([\s\S]+)$/i.exec(chunk);
    if (m) out.push({ q: m[1]!.trim(), a: m[2]!.trim().replace(/\s*\n\s*/g, " ") });
    else if (chunk.trim()) throw badRequest("Write each FAQ as a \"Q:\" line, then an \"A:\" line, with a blank line between FAQs.");
  }
  return out;
}

export async function saveSitePageAction(fd: FormData) {
  return runAction(async () => {
    const actor = await assertStaff("website.publish");
    const str = (k: string) => (typeof fd.get(k) === "string" ? (fd.get(k) as string).trim() : "");
    const input = sitePageInput.parse({
      title: str("title"),
      slug: str("slug") || undefined,
      meta_title: str("meta_title"),
      meta_description: str("meta_description"),
      body: str("body"),
      faqs: parseFaqs(str("faqs")),
      hero_image: str("hero_image") || undefined,
      cta: str("cta"),
      published: fd.get("published") === "on",
    });
    const id = fd.get("id");
    if (id) {
      if (!isUuid(id)) throw badRequest("Invalid page.");
      const p = await updateSitePage(actor, { id }, input);
      return { id: p.id, slug: p.slug };
    }
    const p = await createSitePage(actor, input, "admin");
    return { id: p.id, slug: p.slug };
  });
}

export async function setSitePagePublishedAction(id: string, published: boolean) {
  return runAction(async () => {
    if (!isUuid(id)) throw badRequest("Invalid page.");
    await updateSitePage(await assertStaff("website.publish"), { id }, { published });
    return null;
  });
}

export async function deleteSitePageAction(id: string) {
  return runAction(async () => {
    if (!isUuid(id)) throw badRequest("Invalid page.");
    await deleteSitePage(await assertStaff("website.publish"), { id });
    return null;
  });
}
