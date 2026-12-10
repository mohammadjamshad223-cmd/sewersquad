import Link from "next/link";
import { Bot } from "lucide-react";
import type { Prisma } from "@prisma/client";
import { requireStaffPage } from "@/server/authz/guards";
import { prisma } from "@/server/db";
import { companyTimeZone } from "@/server/services/settings";
import { Card } from "@/components/ui/card";
import { EmptyState, PageHeader, Stat } from "@/components/ui/misc";
import { Tabs } from "@/components/ui/tabs";
import { formatInstant } from "@/lib/dates";

export const metadata = { title: "Pumpy website chats" };

type Turn = { role: "user" | "assistant"; text: string; at: string };
type Estimate = { gallons: number; insideHouston: boolean; totalCents: number };

const TABS = [
  { key: "contact", label: "Left contact info" },
  { key: "estimate", label: "Got a price, no contact" },
  { key: "all", label: "All chats" },
] as const;

const gotEstimate: Prisma.WebsiteChatWhereInput = { NOT: { estimates: { equals: [] } } };
const WHERE: Record<string, Prisma.WebsiteChatWhereInput> = {
  contact: { leadId: { not: null } },
  estimate: { leadId: null, ...gotEstimate },
  all: {},
};

const money = (cents: number) => `$${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default async function WebsiteChats({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  await requireStaffPage("support.manage");
  const sp = await searchParams;
  const tab = sp.tab && sp.tab in WHERE ? sp.tab : "all";
  const tz = await companyTimeZone();
  const weekAgo = new Date(Date.now() - 7 * 24 * 3600 * 1000);
  const [chats, week, withContact, withEstimate] = await Promise.all([
    prisma.websiteChat.findMany({ where: WHERE[tab], orderBy: { lastMessageAt: "desc" }, take: 200, include: { lead: { select: { id: true, leadNumber: true, status: true, firstContactedAt: true } } } }),
    prisma.websiteChat.count({ where: { lastMessageAt: { gte: weekAgo } } }),
    prisma.websiteChat.count({ where: WHERE.contact }),
    prisma.websiteChat.count({ where: WHERE.estimate }),
  ]);

  return (
    <div className="space-y-5">
      <PageHeader title="Pumpy website chats" description="Every conversation visitors have with Pumpy on sewersquadservices.com. Follow up with people who left their number, and see what everyone else is asking." />
      <div className="grid gap-3 sm:grid-cols-3">
        <Stat label="Chats, last 7 days" value={week} />
        <Stat label="Left contact info" value={withContact} hint="Each one is also a website lead" href="/admin/website-chats?tab=contact" tone={withContact ? "success" : "neutral"} />
        <Stat label="Got a price, no contact" value={withEstimate} hint="Interested, but didn't leave a number" href="/admin/website-chats?tab=estimate" />
      </div>
      <Tabs basePath="/admin/website-chats" active={tab} tabs={TABS.map((t) => ({ key: t.key, label: t.label, count: t.key === "contact" ? withContact : t.key === "estimate" ? withEstimate : undefined }))} />
      <Card>
        {chats.length === 0 ? (
          <EmptyState icon={Bot} title="No chats here yet" description="Conversations with Pumpy on the website show up here." />
        ) : (
          <ul className="divide-y">
            {chats.map((c) => {
              const turns = (c.turns as Turn[] | null) ?? [];
              const first = turns.find((t) => t.role === "user")?.text ?? "(no messages)";
              const estimates = (c.estimates as Estimate[] | null) ?? [];
              const last = estimates.at(-1);
              return (
                <li key={c.id} className="flex flex-col gap-2 px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <Link href={`/admin/website-chats/${c.id}`} className="text-[15px] font-semibold hover:text-brand">{c.name || c.phone || c.email || "Anonymous visitor"}</Link>
                      {c.lead && <span className="rounded-full bg-accent-soft px-2 py-0.5 text-[12px] font-semibold text-accent-strong">{c.lead.firstContactedAt ? "Lead · contacted" : "Lead · not contacted"}</span>}
                      {last && <span className="rounded-full bg-warning-soft px-2 py-0.5 text-[12px] font-semibold text-warning">Quoted ~{money(last.totalCents)} · {last.gallons.toLocaleString()} gal</span>}
                    </div>
                    <p className="truncate text-[13px] text-muted-foreground">&ldquo;{first.slice(0, 160)}&rdquo;</p>
                    <p className="text-[12px] text-muted-foreground">{formatInstant(c.lastMessageAt, tz)} · {c.messageCount} messages{c.page ? ` · started on ${c.page}` : ""}</p>
                  </div>
                  <div className="flex shrink-0 gap-2 text-[13px] font-medium">
                    {c.lead && <Link href={`/admin/leads/${c.lead.id}`} className="rounded-lg border px-3 py-1.5 hover:bg-subtle">Open lead</Link>}
                    <Link href={`/admin/website-chats/${c.id}`} className="rounded-lg border px-3 py-1.5 hover:bg-subtle">Read chat</Link>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </div>
  );
}
