import Link from "next/link";
import { FileText, Plus } from "lucide-react";
import { requireStaffPage } from "@/server/authz/guards";
import { prisma } from "@/server/db";
import { companyTimeZone } from "@/server/services/settings";
import { Card } from "@/components/ui/card";
import { EmptyState, PageHeader, Stat } from "@/components/ui/misc";
import { Badge } from "@/components/ui/badge";
import { formatInstant } from "@/lib/dates";
import { SITE_URL } from "@/site/config";

export const metadata = { title: "Website pages" };

export default async function WebsitePages() {
  await requireStaffPage("website.publish");
  const tz = await companyTimeZone();
  const monthAgo = new Date(Date.now() - 30 * 24 * 3600 * 1000);
  const [pages, live, recent] = await Promise.all([
    prisma.sitePage.findMany({ orderBy: { createdAt: "desc" }, take: 500 }),
    prisma.sitePage.count({ where: { published: true } }),
    prisma.sitePage.count({ where: { createdAt: { gte: monthAgo } } }),
  ]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Website pages"
        description="Extra guides on sewersquadservices.com, added here or by your SEO bots through the API. Each one lives at /resources/…, is listed on the Resources page, and is added to the sitemap for Google."
        actions={<Link href="/admin/website-pages/new" className="inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-brand px-3 text-[14px] font-medium text-white hover:opacity-90"><Plus className="size-4" /> New page</Link>}
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <Stat label="Live on the website" value={live} />
        <Stat label="Added in the last 30 days" value={recent} />
      </div>
      <Card>
        {pages.length === 0 ? (
          <EmptyState icon={FileText} title="No pages yet" description="Pages your SEO bots publish through the API (or that you write here) show up in this list." />
        ) : (
          <ul className="divide-y">
            {pages.map((p) => (
              <li key={p.id} className="flex flex-col gap-2 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/admin/website-pages/${p.id}`} className="text-[15px] font-semibold hover:text-brand">{p.title}</Link>
                    <Badge tone={p.published ? "success" : "neutral"} dot>{p.published ? "Live" : "Hidden"}</Badge>
                    <Badge tone={p.source === "api" ? "info" : "brand"}>{p.source === "api" ? "Added by bot" : "Written here"}</Badge>
                  </div>
                  <p className="truncate text-[13px] text-muted-foreground">/resources/{p.slug}</p>
                  <p className="text-[12px] text-muted-foreground">Added {formatInstant(p.createdAt, tz)}{p.updatedAt.getTime() - p.createdAt.getTime() > 60_000 ? ` · changed ${formatInstant(p.updatedAt, tz)}` : ""}</p>
                </div>
                <div className="flex shrink-0 gap-2 text-[13px] font-medium">
                  {p.published && <a href={`${SITE_URL}/resources/${p.slug}`} target="_blank" rel="noreferrer" className="rounded-lg border px-3 py-1.5 hover:bg-subtle">View</a>}
                  <Link href={`/admin/website-pages/${p.id}`} className="rounded-lg border px-3 py-1.5 hover:bg-subtle">Edit</Link>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
