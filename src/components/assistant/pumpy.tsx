"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowUp, RotateCcw, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { company, telHref } from "@/site/config";

type Turn = { role: "user" | "assistant"; text: string };
export type PumpyAudience = "staff" | "driver" | "customer" | "visitor";

const AVATAR = "/brand/pumpy.png";
const STORE = "ss-pumpy-chat";
const HINT_KEY = "ss-pumpy-hint-closed";
/** Website visitors talk to a public, read-nothing Pumpy; signed-in people to the portal one. */
const ENDPOINT = (a: PumpyAudience) => (a === "visitor" ? "/api/site/chat" : "/api/assistant");
const MAX_LEN = (a: PumpyAudience) => (a === "visitor" ? 2000 : 4000);

const COPY: Record<PumpyAudience, { hint: string; hello: string; suggestions: string[] }> = {
  visitor: {
    hint: "Have questions about pumping, pricing, or compliance? Ask me. I answer instantly! 💬",
    hello: "Hi! I'm Pumpy from Sewer Squad. Ask me about our services, how often your trap needs pumping, or Houston grease trap rules. I can also help you request a quote.",
    suggestions: ["How much to pump my grease trap?", "How often should my grease trap be pumped?", "What does a grease trap inspection check?", "Do you serve my area?"],
  },
  customer: {
    hint: "Hi, I'm Pumpy! 👋 Ask me anything about Sewer Squad — your services, invoices, or grease, grit, lint and septic questions.",
    hello: "Hi! I'm Pumpy from Sewer Squad. Ask me about your upcoming services, invoices, or anything about grease traps, grit traps, lint traps and septic.",
    suggestions: ["When is my next service?", "Do I have any unpaid invoices?", "How often should my grease trap be pumped?", "What are signs my septic tank is full?"],
  },
  staff: {
    hint: "Hi, I'm Pumpy! 👋 Ask me anything about Sewer Squad — customers, routes, invoices, documents or how to do something in the portal.",
    hello: "Hi! I'm Pumpy. I can look up customers, today's route, invoices, documents and trucks, or explain where things are in the portal.",
    suggestions: ["What's on today's route?", "Which invoices are overdue?", "Where are the trucks right now?", "How do I record a dump?"],
  },
  driver: {
    hint: "Hi, I'm Pumpy! 👋 Ask me anything about your route, the app, or trap and septic service.",
    hello: "Hi! I'm Pumpy. Ask me about your stops, where something is in the app, or a service question.",
    suggestions: ["What are my stops today?", "How do I record a dump?", "What's the 25% rule?"],
  },
};

const read = <T,>(k: string, store: () => Storage, fallback: T): T => {
  try {
    const v = store().getItem(k);
    return v ? (JSON.parse(v) as T) : fallback;
  } catch {
    return fallback;
  }
};
const write = (k: string, store: () => Storage, v: unknown) => {
  try {
    store().setItem(k, JSON.stringify(v));
  } catch {
    /* storage unavailable: keep in memory only */
  }
};

function Avatar({ size }: { size: number }) {
  const [broken, setBroken] = React.useState(false);
  const ref = React.useRef<HTMLImageElement>(null);
  // An image that failed before hydration never fires onError, so check once mounted.
  React.useEffect(() => {
    const img = ref.current;
    if (img?.complete && img.naturalWidth === 0) setBroken(true);
  }, []);
  if (broken) return <span style={{ width: size, height: size, fontSize: size * 0.42 }} className="grid shrink-0 place-items-center rounded-full bg-brand font-semibold text-brand-foreground ring-2 ring-accent">P</span>;
  // eslint-disable-next-line @next/next/no-img-element
  return <img ref={ref} src={AVATAR} alt="" width={size} height={size} onError={() => setBroken(true)} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />;
}

/** Safe link check: portal paths, Google Maps, phone and email only. */
function safeHref(url: string) {
  if (url.startsWith("/") && !url.startsWith("//")) return url;
  if (/^https:\/\/(www\.)?google\.com\/maps/.test(url)) return url;
  if (/^(tel|mailto|sms):/.test(url)) return url;
  return null;
}

/** Renders **bold** and [text](url) inside one line, without HTML injection. */
function Inline({ text }: { text: string }) {
  const parts: React.ReactNode[] = [];
  const re = /\*\*([^*]+)\*\*|\[([^\]]+)\]\(([^)\s]+)\)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    if (m[1]) parts.push(<strong key={m.index}>{m[1]}</strong>);
    else {
      const href = safeHref(m[3]!);
      if (!href) parts.push(m[2]);
      else if (href.startsWith("/")) parts.push(<Link key={m.index} href={href} className="font-medium text-brand underline underline-offset-2" prefetch={false}>{m[2]}</Link>);
      else parts.push(<a key={m.index} href={href} target="_blank" rel="noreferrer" className="font-medium text-brand underline underline-offset-2">{m[2]}</a>);
    }
    last = re.lastIndex;
  }
  if (last < text.length) parts.push(text.slice(last));
  return <>{parts}</>;
}

function Reply({ text }: { text: string }) {
  const blocks: React.ReactNode[] = [];
  let list: string[] = [];
  const flush = (key: number) => {
    if (list.length) blocks.push(<ul key={`l${key}`} className="ml-4 list-disc space-y-0.5">{list.map((l, i) => <li key={i}><Inline text={l} /></li>)}</ul>);
    list = [];
  };
  text.split("\n").forEach((raw, i) => {
    const line = raw.trimEnd();
    const item = /^\s*(?:[-*•]|\d+\.)\s+(.*)$/.exec(line);
    if (item) return void list.push(item[1]!);
    flush(i);
    if (!line.trim()) return;
    const h = /^#{1,4}\s+(.*)$/.exec(line);
    blocks.push(<p key={i} className={h ? "font-semibold" : undefined}><Inline text={h ? h[1]! : line} /></p>);
  });
  flush(-1);
  return <div className="space-y-2">{blocks}</div>;
}

export function Pumpy({ audience, className }: { audience: PumpyAudience; className?: string }) {
  const copy = COPY[audience];
  /** On the public website Pumpy is bigger and always shows its question bubble. */
  const big = audience === "visitor";
  const [open, setOpen] = React.useState(false);
  const [hint, setHint] = React.useState(false);
  const [turns, setTurns] = React.useState<Turn[]>([]);
  const [draft, setDraft] = React.useState("");
  const [busy, setBusy] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const endRef = React.useRef<HTMLDivElement>(null);
  const inputRef = React.useRef<HTMLTextAreaElement>(null);

  React.useEffect(() => {
    setTurns(read<Turn[]>(`${STORE}-${audience}`, () => sessionStorage, []));
    // On the website the question bubble always shows; in the portal it stays closed once dismissed.
    if (audience === "visitor" || !read(HINT_KEY, () => localStorage, false)) {
      const t = setTimeout(() => setHint(true), 1200);
      return () => clearTimeout(t);
    }
  }, [audience]);
  React.useEffect(() => write(`${STORE}-${audience}`, () => sessionStorage, turns.slice(-(audience === "visitor" ? 18 : 30))), [turns, audience]);
  React.useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ block: "end" });
      inputRef.current?.focus();
    }
  }, [open, turns, busy]);

  const closeHint = () => {
    setHint(false);
    if (audience !== "visitor") write(HINT_KEY, () => localStorage, true);
  };
  /** Website conversations get a random id so the transcript is saved for follow-up. */
  const chatKey = () => {
    if (audience !== "visitor") return undefined;
    const k = `${STORE}-visitor-key`;
    let v = read<string | null>(k, () => sessionStorage, null);
    if (!v) {
      v = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : `${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
      write(k, () => sessionStorage, v);
    }
    return v;
  };
  const startOver = () => {
    setTurns([]);
    setError(null);
    if (audience === "visitor") write(`${STORE}-visitor-key`, () => sessionStorage, null);
  };

  async function send(text: string) {
    const q = text.trim();
    if (!q || busy) return;
    const next = [...turns, { role: "user" as const, text: q.slice(0, MAX_LEN(audience)) }];
    setTurns(next);
    setDraft("");
    setError(null);
    setBusy(true);
    try {
      const res = await fetch(ENDPOINT(audience), { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ messages: next.slice(-19), chatKey: chatKey(), page: window.location.pathname }) });
      const data = (await res.json().catch(() => ({}))) as { reply?: string; error?: string };
      if (!res.ok || !data.reply) throw new Error(data.error || "Pumpy couldn't answer right now. Try again in a moment.");
      setTurns([...next, { role: "assistant", text: data.reply }]);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
      setTurns(next.slice(0, -1));
      setDraft(q);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={cn("fixed right-4 z-40 flex flex-col items-end gap-3 print:hidden", className ?? "bottom-4")}>
      {open && (
        <section role="dialog" aria-label="Chat with Pumpy" className={cn("flex w-[min(380px,calc(100vw-2rem))]", big ? "h-[min(560px,calc(100dvh-14rem))]" : "h-[min(560px,calc(100dvh-7rem))]", "flex-col overflow-hidden rounded-2xl border bg-surface shadow-xl")}>
          <header className="flex items-center gap-3 border-b bg-brand px-4 py-3 text-brand-foreground">
            <Avatar size={36} />
            <div className="min-w-0 flex-1">
              <p className="text-[15px] font-semibold leading-tight">Pumpy</p>
              <p className="text-[12px] opacity-80">Sewer Squad assistant</p>
            </div>
            {turns.length > 0 && <button type="button" onClick={startOver} className="rounded-md p-1.5 hover:bg-white/15" aria-label="Start over" title="Start over"><RotateCcw className="size-4" /></button>}
            <button type="button" onClick={() => setOpen(false)} className="rounded-md p-1.5 hover:bg-white/15" aria-label="Close chat"><X className="size-4" /></button>
          </header>
          <div className="flex-1 space-y-3 overflow-y-auto px-4 py-4 text-[14px] leading-relaxed" aria-live="polite">
            <div className="flex gap-2">
              <Avatar size={28} />
              <div className="rounded-2xl rounded-tl-sm bg-subtle px-3 py-2">{copy.hello}</div>
            </div>
            {turns.length === 0 && (
              <div className="flex flex-wrap gap-2 pl-9">
                {copy.suggestions.map((s) => <button key={s} type="button" onClick={() => send(s)} className="rounded-full border px-3 py-1 text-[13px] hover:bg-subtle">{s}</button>)}
              </div>
            )}
            {turns.map((t, i) =>
              t.role === "user" ? (
                <div key={i} className="ml-10 rounded-2xl rounded-tr-sm bg-brand px-3 py-2 text-brand-foreground whitespace-pre-wrap">{t.text}</div>
              ) : (
                <div key={i} className="flex gap-2">
                  <Avatar size={28} />
                  <div className="min-w-0 rounded-2xl rounded-tl-sm bg-subtle px-3 py-2"><Reply text={t.text} /></div>
                </div>
              ),
            )}
            {busy && (
              <div className="flex items-center gap-2">
                <Avatar size={28} />
                <div className="rounded-2xl rounded-tl-sm bg-subtle px-3 py-2 text-muted-foreground">Pumpy is looking that up…</div>
              </div>
            )}
            {error && <p role="alert" className="rounded-lg bg-danger-soft px-3 py-2 text-[13px] text-danger">{error}</p>}
            <div ref={endRef} />
          </div>
          <form onSubmit={(e) => { e.preventDefault(); void send(draft); }} className="flex items-end gap-2 border-t p-3">
            <textarea
              ref={inputRef}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); void send(draft); } }}
              rows={1}
              maxLength={MAX_LEN(audience)}
              placeholder="Ask Pumpy…"
              aria-label="Your question"
              className="max-h-28 min-h-10 flex-1 resize-none rounded-xl border bg-background px-3 py-2 text-[14px] outline-none focus:ring-2 focus:ring-brand/40"
            />
            <button type="submit" disabled={busy || !draft.trim()} className="grid size-10 shrink-0 place-items-center rounded-xl bg-brand text-brand-foreground disabled:opacity-40" aria-label="Send"><ArrowUp className="size-4" /></button>
          </form>
          {big && <p className="px-3 pb-2 text-center text-[11px] text-muted-foreground">Chats are saved so our team can help. Need us now? Call or text <a href={telHref} className="underline">{company.phoneDisplay}</a>.</p>}
        </section>
      )}

      <div className="flex items-end gap-2">
        {hint && !open && (
          <div className={cn("relative mb-2 rounded-2xl rounded-br-sm border bg-surface shadow-lg", big ? "max-w-[min(290px,calc(100vw-8rem))] px-4 py-3 pr-8 text-[15px] font-medium leading-snug text-foreground ring-2 ring-accent/40" : "max-w-[250px] px-3 py-2 pr-7 text-[13px] leading-snug")}>
            <button type="button" onClick={() => { setOpen(true); if (!big) closeHint(); }} className="text-left">{copy.hint}</button>
            <button type="button" onClick={closeHint} className="absolute right-1.5 top-1.5 rounded p-0.5 text-muted-foreground hover:bg-subtle" aria-label="Hide message"><X className="size-3.5" /></button>
          </div>
        )}
        <button
          type="button"
          onClick={() => { setOpen((o) => !o); if (!big) closeHint(); }}
          aria-label={open ? "Close Pumpy" : "Chat with Pumpy, the Sewer Squad assistant"}
          aria-expanded={open}
          className={cn("relative shrink-0 rounded-full shadow-lg ring-white transition-transform hover:scale-105 focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-brand/50 dark:ring-surface", big ? "size-20 ring-4" : "size-16 ring-2")}
        >
          {big && !open && <span aria-hidden className="absolute inset-0 -z-10 animate-ping rounded-full bg-accent/50 [animation-iteration-count:5]" />}
          <Avatar size={big ? 80 : 64} />
        </button>
      </div>
    </div>
  );
}
