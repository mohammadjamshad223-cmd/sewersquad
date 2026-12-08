import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import type { CallOutcome, Prisma } from "@prisma/client";
import { requireStaffPage } from "@/server/authz/guards";
import { prisma } from "@/server/db";
import { ANSWERED, OUTCOMES, OUTCOME_LABEL } from "@/server/services/call-lists";
import { companyTimeZone } from "@/server/services/settings";
import { Card } from "@/components/ui/card";
import { PageHeader } from "@/components/ui/misc";
import { Tabs } from "@/components/ui/tabs";
import { dateFromKey, formatInstant, todayKey } from "@/lib/dates";
import { AddBusinessesDialog, ArchiveListButton, EntryRow } from "../lead-list-ui";

export const metadata = { title: "Lead list" };

const RETRY: CallOutcome[] = ["NO_ANSWER", "VOICEMAIL", "CALL_BACK"];
const DONE: CallOutcome[] = ["NOT_INTERESTED", "WRONG_NUMBER"];
const FILTERS: Record<string, { label: string; where: Prisma.CallListEntryWhereInput }> = {
  all: { label: "All", where: {} },
  todo: { label: "To call", where: { outcome: "NOT_CALLED" } },
  retry: { label: "Try again", where: { outcome: { in: RETRY } } },
  answered: { label: "Answered", where: { outcome: { in: ANSWERED } } },
  interested: { label: "Interested", where: { outcome: "INTERESTED" } },
  done: { label: "Not a fit", where: { outcome: { in: DONE } } },
};

export default async function LeadList({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ tab?: string }> }) {
  await requireStaffPage("support.manage");
  const { id } = await params;
  const sp = await searchParams;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const list = await prisma.callList.findUnique({ where: { id } });
  if (!list) notFound();
  const f = sp.tab && sp.tab in FILTERS ? sp.tab : "all";
  const tz = await companyTimeZone();
  const today = todayKey(tz);
  const [entries, counts] = await Promise.all([
    prisma.callListEntry.findMany({
      where: { listId: id, ...FILTERS[f]!.where },
      orderBy: [{ sortOrder: "asc" }],
      include: { calls: { orderBy: { calledAt: "desc" }, take: 1, select: { note: true } } },
    }),
    prisma.callListEntry.groupBy({ by: ["outcome"], where: { listId: id }, _count: true }),
  ]);
  const n = (o?: CallOutcome[]) => counts.filter((c) => !o || o.includes(c.outcome)).reduce((s, c) => s + c._count, 0);
  const tabCounts: Record<string, number> = { todo: n(["NOT_CALLED"]), retry: n(RETRY), answered: n(ANSWERED), interested: n(["INTERESTED"]), done: n(DONE), all: n() };
  const due = (e: (typeof entries)[number]) => e.outcome === "CALL_BACK" && e.followUpOn && e.followUpOn <= dateFromKey(today);
  // Call-backs that are due come first; otherwise list order.
  const sorted = [...entries].sort((a, b) => Number(due(b)) - Number(due(a)));

  return (
    <div className="space-y-5">
      <Link href="/admin/lead-lists" className="inline-flex items-center gap-1 text-[13px] text-muted-foreground hover:text-foreground"><ArrowLeft className="h-4 w-4" /> Lead lists</Link>
      <PageHeader
        title={list.name}
        description={`${n()} businesses · ${n() - n(["NOT_CALLED"])} reached out · ${n(ANSWERED)} answered · added ${formatInstant(list.createdAt, tz)}${list.source === "api" ? " by your agent" : ""}`}
        actions={<div className="flex gap-2"><AddBusinessesDialog listId={list.id} /><ArchiveListButton listId={list.id} archived={Boolean(list.archivedAt)} /></div>}
      />
      {list.notes && <p className="text-[14px] text-muted-foreground">{list.notes}</p>}
      <Tabs basePath={`/admin/lead-lists/${list.id}`} active={f} tabs={Object.entries(FILTERS).map(([key, v]) => ({ key, label: v.label, count: tabCounts[key] }))} />
      <Card>
        <ul className="divide-y">
          {sorted.map((e) => (
            <EntryRow
              key={e.id}
              today={today}
              outcomes={OUTCOMES.map((o) => ({ value: o.value, label: o.label }))}
              labels={OUTCOME_LABEL}
              e={{
                id: e.id,
                businessName: e.businessName,
                contactName: e.contactName,
                phone: e.phone,
                email: e.email,
                address: e.address,
                website: e.website,
                notes: e.notes,
                outcome: e.outcome,
                attempts: e.attempts,
                lastCalled: e.lastCalledAt ? formatInstant(e.lastCalledAt, tz) : null,
                followUpOn: e.followUpOn ? e.followUpOn.toISOString().slice(0, 10) : null,
                leadId: e.leadId,
                lastNote: e.calls[0]?.note ?? null,
              }}
            />
          ))}
          {sorted.length === 0 && <li className="px-4 py-10 text-center text-[13px] text-muted-foreground">Nothing here.</li>}
        </ul>
      </Card>
    </div>
  );
}
