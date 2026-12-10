import "server-only";
import { prisma } from "../db";
import { audit } from "../audit";
import { badRequest, notFound } from "../errors";
import type { Actor } from "../auth/session";
import { assertStaffActor } from "../authz/check";

/** Payments that represent money actually received; these block removal. */
const MONEY_IN = ["SUCCEEDED", "PROCESSING", "PARTIALLY_REFUNDED", "DISPUTED"] as const;
const REASON = "Duplicate entry — customer removed";

/** What removing a customer would affect, for the confirmation dialog. */
export async function customerRemovalPreview(organizationId: string) {
  const [locations, jobs, manifests, invoices, paid] = await Promise.all([
    prisma.serviceLocation.count({ where: { organizationId, deletedAt: null } }),
    prisma.job.count({ where: { organizationId, status: { not: "CANCELLED" } } }),
    prisma.manifest.count({ where: { organizationId, status: { not: "VOIDED" } } }),
    prisma.invoice.count({ where: { organizationId, status: { notIn: ["VOID"] } } }),
    prisma.payment.count({ where: { organizationId, status: { in: [...MONEY_IN] } } }),
  ]);
  return { locations, jobs, manifests, invoices, paymentsReceived: paid };
}

/**
 * Remove a customer that was entered by mistake (e.g. a duplicate). The customer, its locations
 * and equipment disappear from lists, search and reports. Its jobs are cancelled, invoices
 * voided and manifests voided — manifests are regulated records, so they are kept, never erased.
 * Portal access is removed and recurring plans ended. Refused when money was received.
 */
export async function removeDuplicateCustomer(actor: Actor, organizationId: string, confirmName: string) {
  assertStaffActor(actor, "customers.deactivate");
  assertStaffActor(actor, "settings.write");
  return prisma.$transaction(
    async (tx) => {
      const org = await tx.organization.findFirst({ where: { id: organizationId, deletedAt: null } });
      if (!org) throw notFound();
      if (confirmName.trim().toLowerCase() !== org.name.trim().toLowerCase()) throw badRequest(`Type the customer name exactly ("${org.name}") to confirm.`);
      if (await tx.payment.count({ where: { organizationId, status: { in: [...MONEY_IN] } } })) {
        throw badRequest("This customer has payments recorded, so it can't be removed. Refund or move those payments first, or deactivate the customer instead.");
      }
      const now = new Date();
      const jobs = await tx.job.findMany({ where: { organizationId, status: { not: "CANCELLED" } }, select: { id: true, status: true } });
      const jobIds = jobs.map((j) => j.id);
      await tx.disposalLoadAllocation.deleteMany({ where: { jobId: { in: jobIds } } });
      await tx.job.updateMany({ where: { id: { in: jobIds } }, data: { status: "CANCELLED", cancellationReason: REASON, loadClearedAt: now } });
      await tx.jobAssignment.updateMany({ where: { jobId: { in: jobIds }, endedAt: null }, data: { endedAt: now } });
      const invoices = await tx.invoice.updateMany({ where: { organizationId, status: { not: "VOID" } }, data: { status: "VOID", voidedAt: now, voidReason: REASON, balanceCents: 0 } });
      const manifests = await tx.manifest.updateMany({ where: { organizationId, status: { not: "VOIDED" } }, data: { status: "VOIDED", voidedAt: now, voidReason: REASON } });
      await tx.servicePlan.updateMany({ where: { organizationId, status: { not: "ENDED" } }, data: { status: "ENDED" } });
      await tx.organizationMembership.deleteMany({ where: { organizationId } });
      await tx.serviceAsset.updateMany({ where: { organizationId, deletedAt: null }, data: { deletedAt: now } });
      const locations = await tx.serviceLocation.updateMany({ where: { organizationId, deletedAt: null }, data: { deletedAt: now, status: "INACTIVE" } });
      await tx.organization.update({ where: { id: organizationId }, data: { deletedAt: now, status: "INACTIVE", updatedById: actor.userId } });
      await audit(tx, {
        actorId: actor.userId,
        action: "customer.remove_duplicate",
        entityType: "Organization",
        entityId: organizationId,
        organizationId,
        before: { name: org.name, accountNumber: org.accountNumber, jobStatuses: jobs.map((j) => j.status) },
        after: { removed: true, locations: locations.count, jobsCancelled: jobIds.length, invoicesVoided: invoices.count, manifestsVoided: manifests.count },
        reason: REASON,
      });
      return { name: org.name };
    },
    { timeout: 30_000 },
  );
}

const JOB_REASON = "Duplicate entry — job removed";

/** What removing a duplicate job would affect, for the confirmation dialog. */
export async function jobRemovalPreview(jobId: string) {
  const invoices = await prisma.invoice.findMany({ where: { jobId, status: { not: "VOID" } }, select: { invoiceNumber: true, _count: { select: { allocations: true } } } });
  return {
    invoicesToVoid: invoices.filter((i) => i._count.allocations === 0).map((i) => i.invoiceNumber),
    invoicesKept: invoices.filter((i) => i._count.allocations > 0).map((i) => i.invoiceNumber),
  };
}

/**
 * Remove a job entered by mistake (e.g. a duplicate), even one already completed. The job becomes
 * Cancelled so its gallons, load and stats drop out; its manifest is voided (kept, never erased);
 * its unpaid invoices are voided. Invoices with payments on them, and the payments, are left alone.
 */
export async function removeDuplicateJob(actor: Actor, jobId: string, confirmJobNumber: string) {
  assertStaffActor(actor, "jobs.write");
  assertStaffActor(actor, "settings.write");
  return prisma.$transaction(
    async (tx) => {
      const job = await tx.job.findUnique({ where: { id: jobId } });
      if (!job) throw notFound();
      if (job.status === "CANCELLED") throw badRequest("This job is already cancelled.");
      if (confirmJobNumber.trim().toUpperCase() !== job.jobNumber.toUpperCase()) throw badRequest(`Type the job number exactly (${job.jobNumber}) to confirm.`);
      const now = new Date();
      await tx.disposalLoadAllocation.deleteMany({ where: { jobId } });
      await tx.job.update({ where: { id: jobId }, data: { status: "CANCELLED", cancellationReason: JOB_REASON, loadClearedAt: now, updatedById: actor.userId } });
      await tx.jobStatusEvent.create({ data: { jobId, fromStatus: job.status, toStatus: "CANCELLED", actorId: actor.userId, note: JOB_REASON } });
      await tx.jobAssignment.updateMany({ where: { jobId, endedAt: null }, data: { endedAt: now } });
      const manifests = await tx.manifest.updateMany({ where: { jobId, status: { not: "VOIDED" } }, data: { status: "VOIDED", voidedAt: now, voidReason: JOB_REASON } });
      const unpaid = await tx.invoice.findMany({ where: { jobId, status: { not: "VOID" }, allocations: { none: {} } }, select: { id: true } });
      await tx.invoice.updateMany({ where: { id: { in: unpaid.map((i) => i.id) } }, data: { status: "VOID", voidedAt: now, voidReason: JOB_REASON, balanceCents: 0 } });
      await audit(tx, {
        actorId: actor.userId,
        action: "job.remove_duplicate",
        entityType: "Job",
        entityId: jobId,
        organizationId: job.organizationId,
        before: { status: job.status },
        after: { status: "CANCELLED", manifestsVoided: manifests.count, invoicesVoided: unpaid.length },
        reason: JOB_REASON,
      });
      return { jobNumber: job.jobNumber };
    },
    { timeout: 30_000 },
  );
}
