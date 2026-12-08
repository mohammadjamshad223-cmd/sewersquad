"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import type { CallOutcome } from "@prisma/client";
import { Archive, ArchiveRestore, Check, ExternalLink, Globe, Mail, MapPin, Phone, Plus, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { FormDialog } from "@/components/ui/dialog";
import { ActionForm, Field, SubmitButton, type ActionState } from "@/components/ui/form";
import { addBusinessesAction, archiveCallListAction, createCallListAction, entryToLeadAction, logCallAction } from "@/app/admin/_actions/lead-lists";
import { cn } from "@/lib/utils";

type Act = (s: ActionState, fd: FormData) => Promise<ActionState>;
const tel = (p: string) => p.replace(/[^\d+]/g, "");

export const OUTCOME_STYLE: Record<CallOutcome, string> = {
  NOT_CALLED: "bg-subtle text-muted-foreground",
  ANSWERED: "bg-success-soft text-success",
  INTERESTED: "bg-accent-soft text-accent-strong",
  CALL_BACK: "bg-info-soft text-info",
  NO_ANSWER: "bg-warning-soft text-warning",
  VOICEMAIL: "bg-warning-soft text-warning",
  NOT_INTERESTED: "bg-subtle text-muted-foreground",
  WRONG_NUMBER: "bg-danger-soft text-danger",
};

const PASTE_HINT = "One business per line: name, phone, address\nTaco Town, 713-555-0100, 500 Main St Houston\nBurger Barn, 281-555-0199";

export function NewListDialog() {
  const router = useRouter();
  return (
    <FormDialog trigger={<Button size="sm"><Plus /> New list</Button>} title="New lead list" description="Your AI agent can add lists for you each day. To add one yourself, paste the businesses below." size="lg">
      {(close) => (
        <ActionForm action={createCallListAction as Act} className="space-y-4" refresh={false} onSuccess={(s) => { close(); if (s.ok) router.push(`/admin/lead-lists/${(s.data as { id: string }).id}`); }}>
          <Field label="List name" name="name" required><Input placeholder="e.g. Heights restaurants" /></Field>
          <Field label="Businesses" name="businesses" hint="Optional. You can add more later."><Textarea rows={8} placeholder={PASTE_HINT} /></Field>
          <SubmitButton>Create list</SubmitButton>
        </ActionForm>
      )}
    </FormDialog>
  );
}

export function AddBusinessesDialog({ listId }: { listId: string }) {
  return (
    <FormDialog trigger={<Button size="sm" variant="secondary"><Plus /> Add businesses</Button>} title="Add businesses" size="lg">
      {(close) => (
        <ActionForm action={addBusinessesAction as Act} className="space-y-4" onSuccess={close}>
          <input type="hidden" name="listId" value={listId} />
          <Field label="Businesses" name="businesses" required hint="Duplicates (same phone or name) are skipped."><Textarea rows={8} placeholder={PASTE_HINT} /></Field>
          <SubmitButton>Add</SubmitButton>
        </ActionForm>
      )}
    </FormDialog>
  );
}

export function ArchiveListButton({ listId, archived }: { listId: string; archived: boolean }) {
  const router = useRouter();
  const [pending, start] = React.useTransition();
  return (
    <Button size="sm" variant="ghost" disabled={pending} onClick={() => start(async () => { const r = await archiveCallListAction(listId, !archived); if (!r.ok) toast.error(r.error); else { toast.success(archived ? "List restored." : "List archived."); router.refresh(); } })}>
      {archived ? <><ArchiveRestore /> Restore</> : <><Archive /> Archive</>}
    </Button>
  );
}

type Entry = {
  id: string;
  businessName: string;
  contactName: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  website: string | null;
  notes: string | null;
  outcome: CallOutcome;
  attempts: number;
  lastCalled: string | null;
  followUpOn: string | null;
  leadId: string | null;
  lastNote: string | null;
};

/**
 * One business. The box on the left is "reached out": tapping it opens the result picker
 * (answered, no answer, voicemail…); tapping a checked box offers to un-check it.
 */
export function EntryRow({ e, outcomes, labels, today }: { e: Entry; outcomes: { value: CallOutcome; label: string }[]; labels: Record<CallOutcome, string>; today: string }) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [note, setNote] = React.useState("");
  const [followUp, setFollowUp] = React.useState(e.followUpOn ?? "");
  const [pending, start] = React.useTransition();
  const reached = e.outcome !== "NOT_CALLED";

  const save = (outcome: CallOutcome) =>
    start(async () => {
      const r = await logCallAction(e.id, outcome, note, outcome === "CALL_BACK" ? followUp : undefined);
      if (!r.ok) return void toast.error(r.error);
      setOpen(false);
      setNote("");
      toast.success(outcome === "NOT_CALLED" ? "Marked as not called." : `${e.businessName}: ${labels[outcome]}`);
      router.refresh();
    });
  const toLead = () =>
    start(async () => {
      const r = await entryToLeadAction(e.id);
      if (!r.ok) return void toast.error(r.error);
      toast.success("Added to Leads & inquiries.");
      router.refresh();
    });

  return (
    <li className={cn("px-4 py-3", pending && "opacity-60")}>
      <div className="flex gap-3">
        <button
          type="button"
          role="checkbox"
          aria-checked={reached}
          aria-label={reached ? `${e.businessName} reached out, ${labels[e.outcome]}. Tap to change` : `Mark ${e.businessName} as reached out`}
          onClick={() => (reached && !open ? (window.confirm(`Mark ${e.businessName} as not called?`) ? save("NOT_CALLED") : setOpen(true)) : setOpen((o) => !o))}
          className={cn("mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-md border-2 transition", reached ? "border-success bg-success text-white" : "border-input hover:border-brand")}
        >
          {reached && <Check className="h-4 w-4" strokeWidth={3} aria-hidden />}
        </button>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-semibold">{e.businessName}</span>
            <span className={cn("rounded-full px-2 py-0.5 text-[12px] font-medium", OUTCOME_STYLE[e.outcome])}>{labels[e.outcome]}{e.outcome === "CALL_BACK" && e.followUpOn ? ` · ${e.followUpOn}` : ""}</span>
            {e.attempts > 1 && <span className="text-[12px] text-muted-foreground">{e.attempts} calls</span>}
            {e.leadId && <Link href={`/admin/leads/${e.leadId}`} className="flex items-center gap-1 text-[12px] font-medium text-brand hover:underline">In leads <ExternalLink className="h-3 w-3" /></Link>}
          </div>
          <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[13px] text-muted-foreground">
            {e.contactName && <span>{e.contactName}</span>}
            {e.phone && <a href={`tel:${tel(e.phone)}`} className="flex items-center gap-1 font-medium text-brand hover:underline"><Phone className="h-3.5 w-3.5" />{e.phone}</a>}
            {e.email && <a href={`mailto:${e.email}`} className="flex items-center gap-1 hover:text-foreground"><Mail className="h-3.5 w-3.5" />{e.email}</a>}
            {e.address && <a href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(e.address)}`} target="_blank" rel="noreferrer" className="flex items-center gap-1 hover:text-foreground"><MapPin className="h-3.5 w-3.5" />{e.address}</a>}
            {e.website && <a href={/^https?:/i.test(e.website) ? e.website : `https://${e.website}`} target="_blank" rel="noreferrer" className="flex items-center gap-1 hover:text-foreground"><Globe className="h-3.5 w-3.5" />Website</a>}
          </div>
          {e.notes && <p className="mt-1 text-[13px]">{e.notes}</p>}
          {e.lastNote && <p className="mt-1 text-[12px] italic text-muted-foreground">Last call{e.lastCalled ? ` (${e.lastCalled})` : ""}: {e.lastNote}</p>}
          {!e.lastNote && e.lastCalled && <p className="mt-1 text-[12px] text-muted-foreground">Last called {e.lastCalled}</p>}

          {open ? (
            <div className="mt-3 space-y-2 rounded-lg border bg-subtle/60 p-3">
              <p className="text-[13px] font-medium">What happened?</p>
              <div className="flex flex-wrap gap-1.5">
                {outcomes.map((o) => (
                  <button key={o.value} type="button" disabled={pending} onClick={() => save(o.value)} className={cn("rounded-full border px-3 py-1.5 text-[13px] font-medium transition hover:border-brand", e.outcome === o.value && "border-brand bg-brand-soft")}>
                    {o.label}
                  </button>
                ))}
              </div>
              <div className="grid gap-2 sm:grid-cols-[1fr_auto]">
                <Input value={note} onChange={(ev) => setNote(ev.target.value)} placeholder="Note (optional): who you spoke to, what they said…" />
                <label className="flex items-center gap-2 text-[12px] text-muted-foreground">Call back on <Input type="date" min={today} value={followUp} onChange={(ev) => setFollowUp(ev.target.value)} className="w-40" /></label>
              </div>
              <p className="text-[12px] text-muted-foreground">Pick a date before tapping <strong>Call back</strong> to be reminded on that day&apos;s list.</p>
            </div>
          ) : (
            <div className="mt-2 flex flex-wrap gap-2">
              {!reached && <Button size="sm" variant="secondary" onClick={() => setOpen(true)}>Log call</Button>}
              {reached && <Button size="sm" variant="ghost" onClick={() => setOpen(true)}>Log another call</Button>}
              {!e.leadId && (e.outcome === "INTERESTED" || e.outcome === "CALL_BACK" || e.outcome === "ANSWERED") && <Button size="sm" variant="secondary" onClick={toLead} disabled={pending}><UserPlus /> Move to Leads</Button>}
            </div>
          )}
        </div>
      </div>
    </li>
  );
}
