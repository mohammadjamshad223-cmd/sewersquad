import Link from "next/link";
import { notFound } from "next/navigation";
import { requireStaffPage } from "@/server/authz/guards";
import { idParam } from "@/server/params";
import { prisma } from "@/server/db";
import { companyTimeZone } from "@/server/services/settings";
import { Button } from "@/components/ui/button";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { DescriptionList, PageHeader } from "@/components/ui/misc";
import { formatInstant } from "@/lib/dates";
import { cn } from "@/lib/utils";

export const metadata = { title: "Pumpy chat" };

type Turn = { role: "user" | "assistant"; text: string; at: string };
type Estimate = { gallons: number; insideHouston: boolean; totalCents: number };
const money = (cents: number) => `$${(cents / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export default async function WebsiteChatDetail({ params }: { params: Promise<{ id: string }> }) {
  const id = await idParam(params);
  await requireStaffPage("support.manage");
  const chat = await prisma.websiteChat.findUnique({ where: { id }, include: { lead: { select: { id: true, leadNumber: true } } } });
  if (!chat) notFound();
  const tz = await companyTimeZone();
  const turns = (chat.turns as Turn[] | null) ?? [];
  const estimates = (chat.estimates as Estimate[] | null) ?? [];
  const who = chat.name || chat.phone || chat.email || "Anonymous visitor";

  return (
    <div className="space-y-5">
      <PageHeader
        title={who}
        description={`Pumpy chat · started ${formatInstant(chat.startedAt, tz)}`}
        breadcrumbs={[{ label: "Pumpy chats", href: "/admin/website-chats" }, { label: who }]}
        actions={chat.lead ? <Button asChild size="sm"><Link href={`/admin/leads/${chat.lead.id}`}>Open lead {chat.lead.leadNumber}</Link></Button> : undefined}
      />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
        <Card>
          <CardHeader title="Conversation" />
          <CardBody className="space-y-3">
            {turns.length === 0 && <p className="text-sm text-muted-foreground">No messages saved.</p>}
            {turns.map((t, i) => (
              <div key={i} className={cn("max-w-[85%] rounded-2xl px-3.5 py-2.5 text-[14px] leading-relaxed", t.role === "user" ? "ml-auto rounded-tr-sm bg-brand text-brand-foreground" : "rounded-tl-sm bg-subtle")}>
                <p className="whitespace-pre-wrap">{t.text}</p>
                <p className={cn("mt-1 text-[11px]", t.role === "user" ? "text-brand-foreground/70" : "text-muted-foreground")}>{t.role === "user" ? "Visitor" : "Pumpy"} · {formatInstant(new Date(t.at), tz)}</p>
              </div>
            ))}
          </CardBody>
        </Card>
        <div className="space-y-5">
          <Card>
            <CardHeader title="Visitor" />
            <CardBody>
              <DescriptionList
                columns={1}
                items={[
                  { label: "Name", value: chat.name ?? "Not given" },
                  { label: "Phone", value: chat.phone ? <a href={`tel:${chat.phone}`} className="text-brand hover:underline">{chat.phone}</a> : "Not given" },
                  { label: "Email", value: chat.email ? <a href={`mailto:${chat.email}`} className="text-brand hover:underline">{chat.email}</a> : "Not given" },
                  { label: "Business", value: chat.business ?? "Not given" },
                  { label: "Started on", value: chat.page ?? "Unknown page" },
                  { label: "Last message", value: formatInstant(chat.lastMessageAt, tz) },
                ]}
              />
              {!chat.phone && !chat.email && <p className="mt-3 text-[13px] text-muted-foreground">This visitor didn&apos;t leave contact details.</p>}
            </CardBody>
          </Card>
          {estimates.length > 0 && (
            <Card>
              <CardHeader title="Estimates Pumpy gave" />
              <CardBody>
                <ul className="space-y-1.5 text-sm">
                  {estimates.map((e, i) => (
                    <li key={i} className="flex justify-between gap-3"><span>{e.gallons.toLocaleString()} gal · {e.insideHouston ? "City of Houston" : "Outside Houston"}</span><span className="font-semibold tabular-nums">{money(e.totalCents)}</span></li>
                  ))}
                </ul>
              </CardBody>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}
