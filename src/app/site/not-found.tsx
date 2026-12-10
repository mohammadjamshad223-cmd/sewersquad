import { Container, CallBtn, TextBtn, Btn } from "@/site/components/ui";

export const metadata = { title: { absolute: "Page Not Found | Sewer Squad" }, robots: { index: false, follow: true } };

export default function SiteNotFound() {
  return (
    <section className="py-24">
      <Container className="max-w-xl text-center">
        <p className="font-display text-6xl font-black text-site-lime">404</p>
        <h1 className="mt-3 font-display text-3xl font-extrabold text-site-ink">We couldn&apos;t find that page</h1>
        <p className="mt-3 text-site-text">It may have moved. Head home, or call us — we answer 24/7.</p>
        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Btn href="/" variant="navy">Back to home</Btn>
          <CallBtn />
          <TextBtn variant="navy" />
        </div>
      </Container>
    </section>
  );
}
