import { beforeAll, describe, expect, it } from "vitest";
import { prisma, resetDb, seedRbac } from "./helpers";
import { createWebsiteLead, websiteLeadSchema } from "@/server/services/leads";

describe("website leads", () => {
  beforeAll(async () => {
    await resetDb();
    await seedRbac();
  });
  const meta = { ip: "203.0.113.7", userAgent: "test" };

  it("saves a 25% off sign-up with its email and consent", async () => {
    const input = websiteLeadSchema.parse({ name: "Ana Diaz", phone: "(713) 555-0101", email: "Ana@Example.com", emailOptIn: true, smsService: true, offer: "25% off your first service", location: "offer-card", page: "/services" });
    const lead = await createWebsiteLead(input, meta);
    const saved = await prisma.lead.findUniqueOrThrow({ where: { id: lead.id }, include: { activities: true } });
    expect(saved.source).toBe("website");
    expect(saved.email).toBe("ana@example.com");
    expect(saved.subject).toBe("Website offer: 25% off your first service");
    expect(saved.message).toContain("Offer claimed: 25% off your first service");
    expect(saved.message).toContain("Email consent: agreed");
    expect(saved.message).toContain("SMS consent: agreed to service-related texts");
    expect(saved.activities[0]?.body).toMatch(/^Offer sign-up from the website \(offer-card\)/);
  });

  it("keeps a plain quote request as before and rejects a bad email", async () => {
    const lead = await createWebsiteLead(websiteLeadSchema.parse({ name: "Bo", phone: "7135550102", email: "", service: "Grit Trap Cleaning" }), meta);
    expect(lead.subject).toBe("Website quote: Grit Trap Cleaning");
    expect(lead.email).toBeNull();
    expect(websiteLeadSchema.safeParse({ name: "C", phone: "7135550103", email: "nope" }).success).toBe(false);
  });
});
