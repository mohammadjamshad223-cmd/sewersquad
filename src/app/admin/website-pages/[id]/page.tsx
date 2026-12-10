import { notFound } from "next/navigation";
import { requireStaffPage } from "@/server/authz/guards";
import { prisma } from "@/server/db";
import { isUuid } from "@/server/params";
import { PageHeader } from "@/components/ui/misc";
import { DEFAULT_SITE_PAGE_IMAGE, SITE_PAGE_IMAGES } from "@/server/services/site-pages";
import { SITE_URL } from "@/site/config";
import { PageForm } from "../page-form";

export const metadata = { title: "Edit website page" };

export default async function EditWebsitePage({ params }: { params: Promise<{ id: string }> }) {
  await requireStaffPage("website.publish");
  const { id } = await params;
  const p = isUuid(id) ? await prisma.sitePage.findUnique({ where: { id } }) : null;
  if (!p) notFound();
  const faqs = ((p.faqs as { q: string; a: string }[] | null) ?? []).map((f) => `Q: ${f.q}\nA: ${f.a}`).join("\n\n");
  return (
    <div className="space-y-5">
      <PageHeader title={p.title} description={p.source === "api" ? "Added by your SEO bot through the API." : undefined} breadcrumbs={[{ label: "Website pages", href: "/admin/website-pages" }, { label: p.title }]} />
      <PageForm
        siteUrl={SITE_URL}
        images={SITE_PAGE_IMAGES}
        initial={{ id: p.id, title: p.title, slug: p.slug, meta_title: p.metaTitle ?? "", meta_description: p.metaDescription, body: p.body, faqs, hero_image: p.heroImage ?? DEFAULT_SITE_PAGE_IMAGE, cta: p.cta ?? "", published: p.published }}
      />
    </div>
  );
}
