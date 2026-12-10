import { beforeAll, describe, expect, it } from "vitest";
import { prisma, resetDb, seedRbac } from "./helpers";
import { chatContactSchema, recordChatTurn, saveChatContact } from "@/server/services/website-chats";

describe("Pumpy website chats", () => {
  beforeAll(async () => {
    await resetDb();
    await seedRbac();
  });
  const meta = { chatKey: "chat-key-0123456789abcdef", page: "/services/grease-trap-pumping-houston", ip: "203.0.113.9", userAgent: "test" };

  it("saves each question and reply, with the estimates given", async () => {
    await recordChatTurn(meta, "How much for a 1000 gallon trap?", "About $343.20", [{ gallons: 1000, insideHouston: true, totalCents: 34320 }]);
    await recordChatTurn(meta, "Thanks!", "You're welcome", []);
    const chat = await prisma.websiteChat.findUniqueOrThrow({ where: { chatKey: meta.chatKey } });
    expect(chat.messageCount).toBe(4);
    expect((chat.turns as { text: string }[]).map((t) => t.text)).toEqual(["How much for a 1000 gallon trap?", "About $343.20", "Thanks!", "You're welcome"]);
    expect(chat.estimates).toEqual([{ gallons: 1000, insideHouston: true, totalCents: 34320 }]);
    expect(chat.page).toBe(meta.page);
  });

  it("turns shared contact details into one website lead linked to the chat", async () => {
    const lead = await saveChatContact(meta, chatContactSchema.parse({ name: "Sam Lee", phone: "713-555-0123", summary: "1000 gal grease trap, Houston" }));
    expect(lead.source).toBe("website");
    expect(lead.subject).toBe("Pumpy chat: 1000 gal grease trap, Houston");
    const again = await saveChatContact(meta, chatContactSchema.parse({ email: "sam@example.com" }));
    expect(again.id).toBe(lead.id);
    expect(again.email).toBe("sam@example.com");
    expect(again.phone).toBe("713-555-0123");
    const chat = await prisma.websiteChat.findUniqueOrThrow({ where: { chatKey: meta.chatKey } });
    expect(chat.leadId).toBe(lead.id);
    expect(await prisma.lead.count({ where: { source: "website" } })).toBe(1);
  });

  it("finds chats that got a price but left no contact (admin filter)", async () => {
    await recordChatTurn({ ...meta, chatKey: "chat-key-anon-0123456789" }, "Price for 500 gal?", "About $259.99", [{ gallons: 500, insideHouston: true, totalCents: 25999 }]);
    await recordChatTurn({ ...meta, chatKey: "chat-key-anon-nopricexyz" }, "Do you serve Katy?", "Yes!", []);
    const rows = await prisma.websiteChat.findMany({ where: { leadId: null, NOT: { estimates: { equals: [] } } } });
    expect(rows.map((r) => r.chatKey)).toEqual(["chat-key-anon-0123456789"]);
  });

  it("needs a phone number or email", () => {
    expect(chatContactSchema.safeParse({ name: "No Contact" }).success).toBe(false);
    expect(chatContactSchema.safeParse({ phone: "12" }).success).toBe(false);
  });
});
