import { beforeAll, describe, expect, it } from "vitest";
import { prisma, resetDb, seedRbac, staff, org, sentInvoice, job, expectCode } from "./helpers";
import { customerRemovalPreview, removeDuplicateCustomer } from "@/server/services/customer-delete";
import { listOrganizations } from "@/server/services/customers";

describe("removing a duplicate customer", () => {
  beforeAll(async () => {
    await resetDb();
    await seedRbac();
  });

  it("hides the customer, cancels its jobs and voids its invoices, leaving the original alone", async () => {
    const admin = await staff("admin");
    const keep = await org("Hollands Coffee");
    const dup = await org("Hollands Coffee");
    const j = await job(dup.locations[0]!.id);
    const inv = await sentInvoice(dup.org.id, dup.locations[0]!.id, 25_000);
    const keepJob = await job(keep.locations[0]!.id);

    expect(await customerRemovalPreview(dup.org.id)).toMatchObject({ locations: 2, jobs: 1, invoices: 1, paymentsReceived: 0 });
    await expectCode(removeDuplicateCustomer(admin, dup.org.id, "wrong name"), "BAD_REQUEST");
    await removeDuplicateCustomer(admin, dup.org.id, "hollands coffee");

    expect((await prisma.organization.findUniqueOrThrow({ where: { id: dup.org.id } })).deletedAt).not.toBeNull();
    expect(await prisma.job.findUniqueOrThrow({ where: { id: j.id } })).toMatchObject({ status: "CANCELLED" });
    expect(await prisma.invoice.findUniqueOrThrow({ where: { id: inv.id } })).toMatchObject({ status: "VOID", balanceCents: 0 });
    expect(await prisma.serviceLocation.count({ where: { organizationId: dup.org.id, deletedAt: null } })).toBe(0);
    expect((await prisma.job.findUniqueOrThrow({ where: { id: keepJob.id } })).status).not.toBe("CANCELLED");
    const list = await listOrganizations({ q: "Hollands", page: 1 });
    expect(list.items.map((o) => o.id)).toEqual([keep.org.id]);
    await expectCode(removeDuplicateCustomer(admin, dup.org.id, "hollands coffee"), "NOT_FOUND");
  });

  it("refuses when payments were received, and for non-admins", async () => {
    const admin = await staff("admin");
    const dispatcher = await staff("dispatcher");
    const o = await org();
    await prisma.payment.create({ data: { paymentNumber: `PAY-${o.org.id.slice(0, 8)}`, organizationId: o.org.id, amountCents: 1000, status: "SUCCEEDED", method: "CHECK" } });
    expect((await customerRemovalPreview(o.org.id)).paymentsReceived).toBe(1);
    await expectCode(removeDuplicateCustomer(admin, o.org.id, o.org.name), "BAD_REQUEST");
    await expectCode(removeDuplicateCustomer(dispatcher, o.org.id, o.org.name), "FORBIDDEN");
  });
});
