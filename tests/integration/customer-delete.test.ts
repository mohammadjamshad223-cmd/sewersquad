import { beforeAll, describe, expect, it } from "vitest";
import { prisma, resetDb, seedRbac, staff, org, sentInvoice, job, expectCode } from "./helpers";
import { customerRemovalPreview, jobRemovalPreview, removeDuplicateCustomer, removeDuplicateJob } from "@/server/services/customer-delete";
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

  it("removes a completed duplicate job but keeps a paid invoice and the customer", async () => {
    const admin = await staff("admin");
    const o = await org();
    const j = await job(o.locations[0]!.id);
    await prisma.job.update({ where: { id: j.id }, data: { status: "COMPLETED" } });
    const paid = await sentInvoice(o.org.id, o.locations[0]!.id, 10_000);
    await prisma.invoice.update({ where: { id: paid.id }, data: { jobId: j.id } });
    const pay = await prisma.payment.create({ data: { paymentNumber: `PAY-${j.id.slice(0, 8)}`, organizationId: o.org.id, amountCents: 10_000, status: "SUCCEEDED", method: "CHECK" } });
    await prisma.paymentAllocation.create({ data: { paymentId: pay.id, invoiceId: paid.id, amountCents: 10_000 } });

    expect(await jobRemovalPreview(j.id)).toEqual({ invoicesToVoid: [], invoicesKept: [paid.invoiceNumber] });
    await expectCode(removeDuplicateJob(admin, j.id, "J-WRONG"), "BAD_REQUEST");
    await removeDuplicateJob(admin, j.id, j.jobNumber.toLowerCase());

    expect(await prisma.job.findUniqueOrThrow({ where: { id: j.id } })).toMatchObject({ status: "CANCELLED" });
    expect((await prisma.invoice.findUniqueOrThrow({ where: { id: paid.id } })).status).toBe("SENT");
    expect(await prisma.payment.findUniqueOrThrow({ where: { id: pay.id } })).toMatchObject({ status: "SUCCEEDED" });
    expect((await prisma.organization.findUniqueOrThrow({ where: { id: o.org.id } })).deletedAt).toBeNull();
    await expectCode(removeDuplicateJob(admin, j.id, j.jobNumber), "BAD_REQUEST");
  });

  it("voids an unpaid invoice on a removed duplicate job", async () => {
    const admin = await staff("admin");
    const o = await org();
    const j = await job(o.locations[0]!.id);
    await prisma.job.update({ where: { id: j.id }, data: { status: "COMPLETED" } });
    const inv = await sentInvoice(o.org.id, o.locations[0]!.id, 5_000);
    await prisma.invoice.update({ where: { id: inv.id }, data: { jobId: j.id } });
    expect((await jobRemovalPreview(j.id)).invoicesToVoid).toEqual([inv.invoiceNumber]);
    await removeDuplicateJob(admin, j.id, j.jobNumber);
    expect(await prisma.invoice.findUniqueOrThrow({ where: { id: inv.id } })).toMatchObject({ status: "VOID", balanceCents: 0 });
  });
});
