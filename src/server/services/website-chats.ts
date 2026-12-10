import "server-only";
import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { prisma } from "../db";
import { audit } from "../audit";
import { numbers } from "../numbering";
import { staffWithPermission } from "./notifications";

/** Saved conversations with website Pumpy, so staff can follow up with visitors who never called. */

export type ChatMeta = { chatKey: string; page: string; ip: string; userAgent: string };
type Turn = { role: "user" | "assistant"; text: string; at: string };

const MAX_TURNS = 300;

/** Appends one question and Pumpy's reply to the conversation (creating it on the first message). */
export async function recordChatTurn(meta: ChatMeta, question: string, reply: string, estimates: unknown[]) {
  const at = new Date();
  const add: Turn[] = [
    { role: "user", text: question, at: at.toISOString() },
    { role: "assistant", text: reply, at: new Date().toISOString() },
  ];
  await prisma.$transaction(async (tx) => {
    const chat = await tx.websiteChat.findUnique({ where: { chatKey: meta.chatKey }, select: { id: true, turns: true, estimates: true } });
    if (!chat) {
      await tx.websiteChat.create({
        data: { chatKey: meta.chatKey, page: meta.page || null, ip: meta.ip, userAgent: meta.userAgent.slice(0, 300), turns: add, messageCount: add.length, estimates: estimates as Prisma.InputJsonValue[], lastMessageAt: at },
      });
      return;
    }
    const turns = [...((chat.turns as Turn[] | null) ?? []), ...add].slice(-MAX_TURNS);
    await tx.websiteChat.update({
      where: { id: chat.id },
      data: { turns, messageCount: { increment: add.length }, estimates: [...((chat.estimates as unknown[] | null) ?? []), ...estimates] as Prisma.InputJsonValue[], lastMessageAt: at },
    });
  });
}

export const chatContactSchema = z
  .object({
    name: z.string().trim().max(200).optional(),
    phone: z.string().trim().max(40).regex(/^[\d\s()+.\-x]*$/i, "That phone number doesn't look right.").optional(),
    email: z.string().trim().toLowerCase().email("That email doesn't look right.").max(200).optional(),
    business: z.string().trim().max(200).optional(),
    summary: z.string().trim().max(1000).optional(),
  })
  .refine((c) => (c.phone && c.phone.replace(/\D/g, "").length >= 7) || c.email, "A phone number or email is needed.");

/**
 * Saves contact details the visitor shared in the chat and makes (or updates) a website lead for
 * follow-up, linked to the transcript. Staff are notified once, when the lead is created.
 */
export async function saveChatContact(meta: ChatMeta, input: z.infer<typeof chatContactSchema>) {
  const at = new Date();
  const { lead, created } = await prisma.$transaction(async (tx) => {
    const chat =
      (await tx.websiteChat.findUnique({ where: { chatKey: meta.chatKey } })) ??
      (await tx.websiteChat.create({ data: { chatKey: meta.chatKey, page: meta.page || null, ip: meta.ip, userAgent: meta.userAgent.slice(0, 300) } }));
    const contact = {
      name: input.name || chat.name,
      phone: input.phone || chat.phone,
      email: input.email || chat.email,
      business: input.business || chat.business,
    };
    await tx.websiteChat.update({ where: { id: chat.id }, data: contact });
    const message = [
      input.summary && `What they asked about: ${input.summary}`,
      `Shared their contact details in a Pumpy chat on the website${chat.page ? ` (${chat.page})` : ""} so the team can follow up.`,
      "Consent: shared for a follow-up call. No text-message consent was given in the chat.",
    ].filter(Boolean).join("\n\n");

    if (chat.leadId) {
      const lead = await tx.lead.update({
        where: { id: chat.leadId },
        data: { name: contact.name, phone: contact.phone, email: contact.email, company: contact.business, activities: { create: { kind: "note", body: `Updated contact details from the Pumpy chat.${input.summary ? `\n\n${input.summary}` : ""}`, occurredAt: at } } },
      });
      return { lead, created: false };
    }
    const lead = await tx.lead.create({
      data: {
        leadNumber: await numbers.lead(tx),
        source: "website",
        name: contact.name,
        company: contact.business,
        phone: contact.phone,
        email: contact.email,
        subject: `Pumpy chat: ${input.summary || "website visitor asked to be contacted"}`.slice(0, 300),
        message,
        receivedAt: at,
        activities: { create: { kind: "note", body: message, occurredAt: at } },
      },
    });
    await tx.websiteChat.update({ where: { id: chat.id }, data: { leadId: lead.id } });
    await audit(tx, { actorId: null, action: "lead.create_from_pumpy_chat", entityType: "Lead", entityId: lead.id, after: { chatId: chat.id, page: chat.page, ip: meta.ip } });
    return { lead, created: true };
  });

  if (created) {
    const userIds = await staffWithPermission(prisma, "support.manage");
    if (userIds.length) {
      await prisma.notification.createMany({
        data: userIds.map((userId) => ({ userId, type: "admin.support", title: `Pumpy chat lead: ${lead.name ?? lead.phone ?? lead.email ?? "visitor"}`, body: (input.summary || "Asked to be contacted").slice(0, 500), link: `/admin/leads/${lead.id}`, entityType: "Lead", dedupeKey: `lead:${lead.id}` })),
        skipDuplicates: true,
      });
    }
  }
  return lead;
}
