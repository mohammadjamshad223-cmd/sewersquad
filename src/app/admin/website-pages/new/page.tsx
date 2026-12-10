import { requireStaffPage } from "@/server/authz/guards";
import { PageHeader } from "@/components/ui/misc";
import { DEFAULT_SITE_PAGE_IMAGE, SITE_PAGE_IMAGES } from "@/server/services/site-pages";
import { SITE_URL } from "@/site/config";
import { PageForm } from "../page-form";

export const metadata = { title: "New website page" };

export default async function NewWebsitePage() {
  await requireStaffPage("website.publish");
  return (
    <div className="space-y-5">
      <PageHeader title="New website page" breadcrumbs={[{ label: "Website pages", href: "/admin/website-pages" }, { label: "New" }]} />
      <PageForm siteUrl={SITE_URL} images={SITE_PAGE_IMAGES} initial={{ title: "", slug: "", meta_title: "", meta_description: "", body: "", faqs: "", hero_image: DEFAULT_SITE_PAGE_IMAGE, cta: "", published: true }} />
    </div>
  );
}
