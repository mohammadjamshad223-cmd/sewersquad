"use server";

import { z } from "zod";
import type { CallOutcome } from "@prisma/client";
import { assertStaff } from "@/server/authz/guards";
import { formAction, runAction, type ActionResult } from "@/server/action";
import { badRequest } from "@/server/errors";
import { addBusinesses, createCallList, entryToLead, logCall, parsePastedBusinesses, setListArchived } from "@/server/services/call-lists";

const OUTCOME = z.enum(["NOT_CALLED", "ANSWERED", "NO_ANSWER", "VOICEMAIL", "CALL_BACK", "INTERESTED", "NOT_INTERESTED", "WRONG_NUMBER"]);

const _create = formAction(z.object({ name: z.string().trim().min(2, "Name the list.").max(120), businesses: z.string().max(200_000).optional() }), async ({ name, businesses }) => {
  const actor = await assertStaff("support.manage");
  const items = parsePastedBusinesses(businesses ?? "");
  const r = await createCallList(actor, { name, businesses: items });
  return { ok: true, message: `List created with ${r.added} business${r.added === 1 ? "" : "es"}.`, data: { id: r.id } };
});
export async function createCallListAction(p: ActionResult, fd: FormData) { return _create(p, fd); }

const _add = formAction(z.object({ listId: z.string().uuid(), businesses: z.string().trim().min(1, "Paste at least one business.").max(200_000) }), async ({ listId, businesses }) => {
  const actor = await assertStaff("support.manage");
  const items = parsePastedBusinesses(businesses);
  if (!items.length) throw badRequest("Paste at least one business.");
  const r = await addBusinesses(actor, listId, items);
  return { ok: true, message: `Added ${r.added}${r.skipped ? ` (${r.skipped} already on the list)` : ""}.` };
});
export async function addBusinessesAction(p: ActionResult, fd: FormData) { return _add(p, fd); }

export async function logCallAction(entryId: string, outcome: CallOutcome, note?: string, followUpOn?: string) {
  return runAction(async () => {
    const actor = await assertStaff("support.manage");
    await logCall(actor, z.string().uuid().parse(entryId), OUTCOME.parse(outcome), note ?? null, followUpOn || null);
    return null;
  });
}

export async function entryToLeadAction(entryId: string) {
  return runAction(async () => {
    const actor = await assertStaff("support.manage");
    return entryToLead(actor, z.string().uuid().parse(entryId));
  });
}

export async function archiveCallListAction(listId: string, archived: boolean) {
  return runAction(async () => {
    const actor = await assertStaff("support.manage");
    await setListArchived(actor, z.string().uuid().parse(listId), archived);
    return null;
  });
}
