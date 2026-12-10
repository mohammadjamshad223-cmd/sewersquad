import { LegalPage } from "@/site/components/legal-page";
import { legal } from "@/site/content";
import { pageMeta } from "@/site/schema";

export const metadata = pageMeta({ title: legal.terms.metaTitle, description: legal.terms.metaDesc, path: legal.terms.path });

export default function TermsPage() {
  return <LegalPage doc="terms" />;
}
