import type { Metadata } from "next";
import { Urbanist } from "next/font/google";
import { SiteHeader } from "@/site/components/header";
import { SiteFooter } from "@/site/components/footer";
import { PreviewBanner } from "@/site/components/preview-banner";
import { Pumpy } from "@/components/assistant/pumpy";
import { MobileCallBar } from "@/site/components/call-bar";
import { OfferCard, OfferStrip } from "@/site/components/offer";
import { mainNav } from "@/site/nav";
import { SITE_URL, company } from "@/site/config";

const display = Urbanist({ subsets: ["latin"], variable: "--font-display", display: "swap", weight: ["600", "700", "800", "900"] });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  robots: { index: true, follow: true },
  verification: { google: company.googleSiteVerification },
  manifest: null,
};

/**
 * Google Tag Manager runs only on the public website host, so previews and local runs don't count
 * as visits or conversions. The host check happens in the browser because these pages are static.
 */
const GTM = `(function(w,d,s,l,i){if(location.hostname!=='www.sewersquadservices.com')return;w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${company.gtmId}');`;

export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`${display.variable} theme-light flex min-h-screen flex-col bg-white pb-[76px] md:pb-0 font-sans text-site-text antialiased [color-scheme:light]`}>
      <script dangerouslySetInnerHTML={{ __html: GTM }} />
      <OfferStrip />
      <SiteHeader nav={mainNav} />
      <main id="main" className="flex-1">{children}</main>
      <SiteFooter />
      <PreviewBanner />
      <Pumpy audience="visitor" className="bottom-[88px] md:bottom-4" />
      <OfferCard />
      <MobileCallBar />
    </div>
  );
}
