import Link from "next/link";
import { Search } from "lucide-react";
import { requireStaffPage } from "@/server/authz/guards";
import { globalSearch } from "@/server/services/search";
import { Card, CardHeader } from "@/components/ui/card";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { StatusBadge } from "@/components/ui/status-badge";

export const metadata = { title: "Search" };

/** Global search across customers, locations, invoices, manifests, jobs, drivers and trucks (permission-aware). */
export default async function GlobalSearch({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const actor = await requireStaffPage();
  const q = ((await searchParams).q ?? "").trim().slice(0, 100);
  if (q.length < 2) return <div><PageHeader title="Search" /><EmptyState icon={Search} title="Type at least 2 characters" /></div>;
  const groups = await globalSearch(actor, q);
  return (
    <div className="space-y-6">
      <PageHeader title={`Results for “${q}”`} />
      {groups.length === 0 && <EmptyState icon={Search} title="No matches" />}
      {groups.map((g) => (
        <Card key={g.title}>
          <CardHeader title={g.title} />
          <ul className="divide-y">{g.rows.map((r) => <li key={r.href}><Link href={r.href} className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-subtle"><span><span className="block text-sm font-medium">{r.title}</span><span className="text-[12px] text-muted-foreground">{r.sub}</span></span>{r.status && <StatusBadge kind={r.status.kind} status={r.status.value as never} />}</Link></li>)}</ul>
        </Card>
      ))}
    </div>
  );
}
