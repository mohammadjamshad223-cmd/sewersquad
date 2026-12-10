import { beforeAll, describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { prisma, resetDb, seedRbac, staff } from "./helpers";
import { GET as listPages, POST as postPage } from "@/app/api/v1/site-pages/route";
import { PATCH as patchPage } from "@/app/api/v1/site-pages/[id]/route";
import { createApiKey } from "@/server/api-v1/keys";
import { createSitePage, markdownToBlocks, publishedSitePage, publishedSitePages } from "@/server/services/site-pages";
import { sitemapXml } from "@/site/sitemap";

type Handler = (r: NextRequest, ctx: { params: Promise<Record<string, string>> }) => Promise<Response>;
const send = (h: Handler, key: string, body: unknown, params: Record<string, string> = {}, method = "POST") =>
  h(new NextRequest("http://localhost:3000/api/v1/x", { method, headers: { authorization: `Bearer ${key}`, "content-type": "application/json", "x-forwarded-for": "10.0.0.7" }, body: JSON.stringify(body) }), { params: Promise.resolve(params) });

const body = `Grease traps in Bellaire restaurants need regular pumping to stay compliant with city rules and keep drains flowing.

## How often to pump

Most kitchens need service every **90 days**. Busy kitchens may need it monthly.

- Check the 25% rule
- Keep your manifests
1. Call [Sewer Squad](/contact) to schedule

<script>alert(1)</script>Final paragraph with a [bad link](javascript:alert(1)).`;

const page = { title: "Grease Trap Cleaning in Bellaire, TX", meta_description: "Fast, compliant grease trap cleaning for Bellaire restaurants. Manifests saved to your portal. Call or text 24/7.", body, faqs: [{ q: "Do you serve Bellaire?", a: "Yes, every week." }] };

describe("website pages (SEO bots)", () => {
  let writeKey: string, readKey: string, dispatcher: Awaited<ReturnType<typeof staff>>;
  beforeAll(async () => {
    await resetDb();
    await seedRbac();
    const admin = await staff("admin");
    writeKey = (await createApiKey(admin, "SEO bot", "WRITE")).key;
    readKey = (await createApiKey(admin, "Reports", "READ")).key;
    dispatcher = await staff("dispatcher");
  });

  it("turns simple Markdown into page sections", () => {
    expect(markdownToBlocks(body)).toEqual([
      { type: "para", text: "Grease traps in Bellaire restaurants need regular pumping to stay compliant with city rules and keep drains flowing." },
      { type: "heading", text: "How often to pump" },
      { type: "para", text: "Most kitchens need service every 90 days. Busy kitchens may need it monthly." },
      { type: "list", items: ["Check the 25% rule", "Keep your manifests", "Call [Sewer Squad](/contact) to schedule"] },
      { type: "para", text: "alert(1)Final paragraph with a [bad link](javascript:alert(1))." },
    ]);
  });

  it("publishes a page from the API, with the slug built from the title", async () => {
    const res = await send(postPage as Handler, writeKey, page);
    expect(res.status).toBe(201);
    const { data } = await res.json();
    expect(data).toMatchObject({ slug: "grease-trap-cleaning-in-bellaire-tx", url: "https://www.sewersquadservices.com/resources/grease-trap-cleaning-in-bellaire-tx", published: true, source: "api" });
    const live = await publishedSitePage(data.slug);
    expect(live?.metaTitle).toBe("Grease Trap Cleaning in Bellaire, TX | Sewer Squad");
    expect(live?.faqs).toEqual(page.faqs);
    expect(await prisma.auditLog.count({ where: { action: "site_page.create", entityId: data.id } })).toBe(1);

    const dup = await send(postPage as Handler, writeKey, page);
    expect(dup.status).toBe(409);
  });

  it("refuses bad input, built-in guide slugs, read-only keys and staff without the permission", async () => {
    expect((await send(postPage as Handler, writeKey, { ...page, slug: "Bad Slug!" })).status).toBe(400);
    expect((await send(postPage as Handler, writeKey, { ...page, hero_image: "https://evil.test/x.png" })).status).toBe(400);
    expect((await send(postPage as Handler, writeKey, { ...page, slug: "other", extra: 1 })).status).toBe(400);
    expect((await send(postPage as Handler, writeKey, { ...page, slug: "how-often-pump-grease-trap-texas" })).status).toBe(409);
    expect((await send(postPage as Handler, readKey, { ...page, slug: "read-only" })).status).toBe(403);
    await expect(createSitePage(dispatcher, { ...page, slug: "dispatcher" }, "admin")).rejects.toThrow(/permission/);
  });

  it("lists pages, unpublishes and republishes, and adds live pages to the sitemap", async () => {
    const list = await (await listPages(new NextRequest("http://localhost:3000/api/v1/site-pages", { headers: { authorization: `Bearer ${readKey}`, "x-forwarded-for": "10.0.0.7" } }))).json();
    expect(list.total).toBe(1);
    const id = list.data[0].id;

    const off = await send(patchPage as Handler, writeKey, { published: false }, { id }, "PATCH");
    expect((await off.json()).data.published).toBe(false);
    expect(await publishedSitePages()).toHaveLength(0);

    await send(patchPage as Handler, writeKey, { published: true, title: "Grease Trap Pumping in Bellaire, TX" }, { id }, "PATCH");
    const pages = await publishedSitePages();
    expect(pages.map((p) => p.title)).toEqual(["Grease Trap Pumping in Bellaire, TX"]);

    const xml = sitemapXml("2026-12-10", pages.map((p) => ({ path: `/resources/${p.slug}`, changefreq: "monthly" as const, priority: 0.6, lastmod: "2026-12-11" })));
    expect(xml).toContain("<loc>https://www.sewersquadservices.com/resources/grease-trap-cleaning-in-bellaire-tx</loc>\n    <lastmod>2026-12-11</lastmod>");
    expect((await send(patchPage as Handler, writeKey, { published: false }, { id: "00000000-0000-4000-8000-000000000000" }, "PATCH")).status).toBe(404);
  });
});
