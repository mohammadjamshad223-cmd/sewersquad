import { LegalPage } from "@/site/components/legal-page";
import { legal } from "@/site/content";
import { pageMeta } from "@/site/schema";

export const metadata = pageMeta({ title: legal.privacy.metaTitle, description: legal.privacy.metaDesc, path: legal.privacy.path });

export default function PrivacyPage() {
  return <LegalPage doc="privacy" />;
}
