import { prisma } from "@/server/db";
import { listEndpoint, writeEndpoint } from "@/server/api-v1/core";
import { createSitePage, sitePageInput, sitePageJson } from "@/server/services/site-pages";

export const dynamic = "force-dynamic";

/**
 * GET /api/v1/site-pages (any key): the pages added to the website, newest first.
 * POST (read & write key with "Publish website pages"): add a page at /resources/<slug>.
 */
export const GET = listEndpoint(async (q) => {
  const [rows, total] = await Promise.all([
    prisma.sitePage.findMany({ orderBy: { createdAt: "desc" }, skip: (q.page - 1) * q.limit, take: q.limit }),
    prisma.sitePage.count(),
  ]);
  return { total, data: rows.map(sitePageJson) };
});

export const POST = writeEndpoint(sitePageInput, async (actor, body) => ({ status: 201, data: sitePageJson(await createSitePage(actor, body, "api")) }));
