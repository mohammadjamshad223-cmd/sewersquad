import { CalendarCheck } from "lucide-react";
import { CallBtn, TextBtn, Container, RequestBtn } from "./ui";

export function CtaBanner({ title = "Need a Pump-Out or a Quote?", sub = "Request service, get an estimate, or call and talk to our team, 24/7." }: { title?: string; sub?: string }) {
  return (
    <section className="py-12 sm:py-16">
      <Container>
        <div className="relative overflow-hidden rounded-3xl bg-gradient-to-r from-site-deep via-site-navy to-[#0d3a73] px-6 py-8 text-white shadow-[0_24px_60px_-24px_rgba(0,29,63,0.7)] sm:px-10">
          <div aria-hidden className="pointer-events-none absolute -right-16 -top-24 size-72 rounded-full bg-site-lime/15 blur-3xl" />
          <div className="relative flex flex-col gap-6 xl:flex-row xl:items-center">
            <CalendarCheck className="hidden size-14 shrink-0 text-site-lime sm:block" strokeWidth={1.6} aria-hidden />
            <div className="xl:border-r xl:border-white/20 xl:pr-8">
              <h2 className="font-display text-2xl font-extrabold sm:text-3xl">{title}</h2>
              <p className="mt-1 text-white/80">{sub}</p>
            </div>
            <div className="flex flex-col gap-3 sm:flex-row xl:ml-auto xl:shrink-0">
              <CallBtn />
              <TextBtn variant="outline-light" />
              <RequestBtn variant="white" />
            </div>
          </div>
        </div>
      </Container>
    </section>
  );
}
