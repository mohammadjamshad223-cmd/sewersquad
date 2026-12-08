import Link from "next/link";
import { Bot, Star } from "lucide-react";
import { requireStaffPage } from "@/server/authz/guards";
import { callListSummaries } from "@/server/services/call-lists";
import { companyTimeZone } from "@/server/services/settings";
import { prisma } from "@/server/db";
import { Card } from "@/components/ui/card";
import { EmptyState, PageHeader, Stat } from "@/components/ui/misc";
import { Tabs } from "@/components/ui/tabs";
import { dateFromKey, formatInstant, todayKey } from "@/lib/dates";
import { NewListDialog } from "./lead-list-ui";

export const metadata = { title: "Lead lists" };

export default async function LeadLists({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  await requireStaffPage("support.manage");
  const sp = await searchParams;
  const tab = sp.tab === "archived" ? "archived" : "active";
  const tz = await companyTimeZone();
  const today = todayKey(tz);
  const [lists, archivedCount, dueCallBacks, toCall] = await Promise.all([
    callListSummaries({ archivedAt: tab === "archived" ? { not: null } : null }),
    prisma.callList.count({ where: { archivedAt: { not: null } } }),
    prisma.callListEntry.count({ where: { outcome: "CALL_BACK", followUpOn: { lte: dateFromKey(today) }, list: { archivedAt: null } } }),
    prisma.callListEntry.count({ where: { outcome: "NOT_CALLED", list: { archivedAt: null } } }),
  ]);
  return (
    <div className="space-y-5">
      <PageHeader title={<span className="flex items-center gap-2"><Star className="h-6 w-6 fill-warning text-warning" aria-hidden /> Lead lists</span>} description="Businesses to call for new work. Check each one off with what happened, and move the interested ones to Leads to follow up." actions={<NewListDialog />} />
      <div className="grid gap-3 sm:grid-cols-2">
        <Stat label="Still to call" value={toCall} />
        <Stat label="Call-backs due today" value={dueCallBacks} tone={dueCallBacks ? "warning" : "neutral"} />
      </div>
      <Tabs basePath="/admin/lead-lists" active={tab} tabs={[{ key: "active", label: "Lists" }, { key: "archived", label: "Archived", count: archivedCount }]} />
      {lists.length === 0 ? (
        <EmptyState icon={Star} title={tab === "archived" ? "No archived lists" : "No lead lists yet"} description={tab === "archived" ? undefined : "Your AI agent can add a list each day with its API key (POST /api/v1/lead-lists), or tap New list to paste one in."} />
      ) : (
        <Card>
          <ul className="divide-y">
            {lists.map((l) => {
              const pct = l.total ? Math.round((l.called / l.total) * 100) : 0;
              return (
                <li key={l.id}>
                  <Link href={`/admin/lead-lists/${l.id}`} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 hover:bg-subtle">
                    <span className="min-w-0">
                      <span className="flex items-center gap-2 font-medium">{l.name}{l.source === "api" && <span className="flex items-center gap-1 rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-medium text-brand"><Bot className="h-3 w-3" aria-hidden />Agent</span>}</span>
                      <span className="block text-[12px] text-muted-foreground">Added {formatInstant(l.createdAt, tz)} · {l.total} business{l.total === 1 ? "" : "es"}</span>
                    </span>
                    <span className="flex items-center gap-4 text-[13px]">
                      <span className="hidden text-muted-foreground sm:inline">{l.answered} answered · {l.interested} interested{l.callBacks ? ` · ${l.callBacks} call-back${l.callBacks === 1 ? "" : "s"}` : ""}</span>
                      <span className="flex w-36 items-center gap-2">
                        <span className="h-2 flex-1 overflow-hidden rounded-full bg-subtle"><span className="block h-2 rounded-full bg-success" style={{ width: `${pct}%` }} /></span>
                        <span className="w-14 text-right tabular-nums">{l.called}/{l.total}</span>
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </Card>
      )}
    </div>
  );
}
