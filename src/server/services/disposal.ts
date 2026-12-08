import "server-only";
import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "../db";
import { audit } from "../audit";
import { badRequest, forbidden, notFound } from "../errors";
import { numbers } from "../numbering";
import type { Actor } from "../auth/session";
import { hasPermission } from "../authz/check";
import { lineAmountCents } from "@/domain/invoice-math";
import { reconcile, reconcileEvent } from "@/domain/reconciliation";
import { dateFromKey, isDateKey } from "@/lib/dates";
import { parseDollarRateToCentsString } from "@/lib/money";
import { storeDocument } from "./documents";

export const disposalSchema = z.object({
  vehicleId: z.string().uuid("Select a truck."),
  driverId: z.string().uuid().optional().or(z.literal("").transform(() => undefined)),
  facilityId: z.string().uuid("Select a disposal facility."),
  disposedAt: z.string().min(1, "Enter the disposal date and time."),
  wasteType: z.string().trim().min(2).max(120),
  gallons: z.coerce.number().int("Whole gallons only.").min(0).max(20_000),
  ratePerGallon: z.string().optional(),
  ticketNumber: z.string().trim().max(80).optional(),
  openingLoadGallons: z.coerce.number().int().min(0).max(20_000).optional().nullable(),
  closingLoadGallons: z.coerce.number().int().min(0).max(20_000).optional().nullable(),
  adjustmentGallons: z.coerce.number().int().min(-20_000).max(20_000).optional().default(0),
  adjustmentReason: z.string().trim().max(500).optional(),
  facilityAcknowledged: z.coerce.boolean().optional().default(false),
  notes: z.string().trim().max(2000).optional(),
  jobIds: z.array(z.string().uuid()).default([]),
});

/** Per-waste prices set on a facility (cents per gallon as strings), or null when it has none. */
export function facilityRates(f: { ratesByWaste: Prisma.JsonValue | null }): Record<string, string> | null {
  const r = f.ratesByWaste;
  if (!r || typeof r !== "object" || Array.isArray(r)) return null;
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(r)) if (typeof v === "string" || typeof v === "number") out[k] = String(v);
  return Object.keys(out).length ? out : null;
}

/** The price for this waste type at this facility: its per-waste price, else its single rate. */
export function facilityRateCents(f: { ratesByWaste: Prisma.JsonValue | null; ratePerGallonCents: Prisma.Decimal | null }, wasteType: string): string | null {
  return facilityRates(f)?.[wasteType] ?? f.ratePerGallonCents?.toString() ?? null;
}

/** Facility list for the dump screens: name, address, which waste it takes and at what price. */
export async function dumpFacilities() {
  const rows = await prisma.disposalFacility.findMany({ where: { status: "ACTIVE" }, orderBy: { name: "asc" } });
  return rows.map((f) => {
    const rates = facilityRates(f);
    return {
      id: f.id,
      name: f.name,
      address: `${f.addressLine1}, ${f.city}`,
      preset: Boolean(rates),
      // Waste types this site takes; empty means any.
      accepts: rates ? Object.keys(rates) : f.acceptedWasteTypes,
      /** Dollars per gallon by waste type ("" key = default). */
      rates: Object.fromEntries([["", f.ratePerGallonCents ? String(Number(f.ratePerGallonCents) / 100) : ""], ...Object.entries(rates ?? {}).map(([k, v]) => [k, String(Number(v) / 100)])]) as Record<string, string>,
    };
  });
}
export type DumpFacility = Awaited<ReturnType<typeof dumpFacilities>>[number];

/** Jobs on this truck with collected gallons that are not yet allocated to a disposal event. */
export async function unallocatedLoads(vehicleId: string, driverId?: string) {
  const jobs = await prisma.job.findMany({
    where: {
      vehicleId,
      ...(driverId ? { driverId } : {}),
      status: { in: ["SUBMITTED", "COMPLETED"] },
      loadAllocations: { none: {} },
      loadClearedAt: null,
      completedAt: { gte: new Date(Date.now() - 14 * 86_400_000) },
    },
    include: { location: { select: { name: true } }, serviceRecord: { include: { assetRecords: true } } },
    orderBy: { completedAt: "asc" },
  });
  return jobs.map((j) => ({ id: j.id, jobNumber: j.jobNumber, location: j.location.name, completedAt: j.completedAt, gallons: j.serviceRecord?.assetRecords.reduce((s, a) => s + a.gallonsPumped, 0) ?? 0 }));
}

/** Office: hide loads that were already dumped and accounted for outside the portal. */
export async function clearLoads(actor: Actor, jobIds: string[]) {
  if (!hasPermission(actor, "disposal.write")) throw forbidden();
  if (jobIds.length === 0) throw badRequest("Pick at least one load.");
  return prisma.$transaction(async (tx) => {
    const { count } = await tx.job.updateMany({ where: { id: { in: jobIds }, loadAllocations: { none: {} }, loadClearedAt: null }, data: { loadClearedAt: new Date() } });
    await audit(tx, { actorId: actor.userId, action: "disposal.loads_cleared", entityType: "Job", entityId: jobIds[0]!, after: { jobIds, count } });
    return count;
  });
}

export async function recordDisposal(actor: Actor, input: z.infer<typeof disposalSchema>, ticket: { bytes: Uint8Array; name: string } | null) {
  const isDriver = actor.kind === "DRIVER" && actor.driverId;
  if (!isDriver && !hasPermission(actor, "disposal.write")) throw forbidden();
  // Drivers always record their own loads; office staff pick a driver (or default to their own field profile).
  const driverId = isDriver ? actor.driverId! : input.driverId || actor.driverId;
  if (!driverId) throw badRequest("Select the driver.");
  if (input.adjustmentGallons !== 0 && (!input.adjustmentReason || input.adjustmentReason.length < 3)) throw badRequest("Explain the load adjustment.");
  const disposedAt = new Date(input.disposedAt);
  if (Number.isNaN(disposedAt.getTime())) throw badRequest("Invalid disposal time.");
  if (disposedAt.getTime() > Date.now() + 10 * 60_000) throw badRequest("Disposal time cannot be in the future.");

  const facility = await prisma.disposalFacility.findUnique({ where: { id: input.facilityId } });
  if (!facility || facility.status !== "ACTIVE") throw badRequest("Facility not available.");
  const rates = facilityRates(facility);
  if (rates && !(input.wasteType in rates)) throw badRequest(`${facility.name} only takes ${Object.keys(rates).join(", ").toLowerCase()}.`);
  const rate = input.ratePerGallon ? parseDollarRateToCentsString(input.ratePerGallon) : facilityRateCents(facility, input.wasteType);
  if (rate === null) throw badRequest("Enter the disposal rate per gallon (no default rate is configured for this facility).");

  // Allocations: only jobs on this truck that are not yet allocated.
  const loads = await prisma.job.findMany({
    where: { id: { in: input.jobIds }, vehicleId: input.vehicleId, loadAllocations: { none: {} }, ...(isDriver ? { driverId } : {}) },
    include: { serviceRecord: { include: { assetRecords: true } } },
  });
  if (loads.length !== input.jobIds.length) throw badRequest("Some selected loads are not on this truck or are already allocated.");

  return prisma.$transaction(async (tx) => {
    const event = await tx.disposalEvent.create({
      data: {
        eventNumber: await numbers.disposal(tx),
        driverId,
        vehicleId: input.vehicleId,
        facilityId: facility.id,
        disposedAt,
        wasteType: input.wasteType,
        gallons: input.gallons,
        ratePerGallonCents: new Prisma.Decimal(rate),
        totalCostCents: lineAmountCents(String(input.gallons), rate),
        ticketNumber: input.ticketNumber || null,
        openingLoadGallons: input.openingLoadGallons ?? null,
        closingLoadGallons: input.closingLoadGallons ?? null,
        adjustmentGallons: input.adjustmentGallons,
        adjustmentReason: input.adjustmentReason || null,
        facilityAcknowledged: input.facilityAcknowledged,
        notes: input.notes || null,
        recordedById: actor.userId,
        allocations: { create: loads.map((j) => ({ jobId: j.id, gallons: j.serviceRecord?.assetRecords.reduce((s, a) => s + a.gallonsPumped, 0) ?? 0 })) },
      },
    });
    if (ticket) {
      await storeDocument(tx, { bytes: ticket.bytes, fileName: ticket.name, type: "DISPOSAL_TICKET", title: `Disposal ticket ${input.ticketNumber ?? event.eventNumber}`, disposalEventId: event.id, vehicleId: input.vehicleId, uploadedById: actor.userId });
    }
    await audit(tx, { actorId: actor.userId, action: "disposal.record", entityType: "DisposalEvent", entityId: event.id, after: { ...input, rate } });
    return event;
  });
}

export async function eventReconciliation(eventId: string) {
  const e = await prisma.disposalEvent.findUnique({ where: { id: eventId }, include: { allocations: true } });
  if (!e) throw notFound();
  return reconcileEvent({ gallons: e.gallons, openingLoadGallons: e.openingLoadGallons, closingLoadGallons: e.closingLoadGallons, adjustmentGallons: e.adjustmentGallons, allocatedGallons: e.allocations.reduce((s, a) => s + a.gallons, 0) });
}

/** Per-truck reconciliation for a date range (collected by completion time vs. disposed). */
export async function fleetReconciliation(fromKey: string, toKey: string) {
  if (!isDateKey(fromKey) || !isDateKey(toKey)) throw badRequest("Invalid date range.");
  const from = dateFromKey(fromKey);
  const to = new Date(dateFromKey(toKey).getTime() + 86_400_000);
  const vehicles = await prisma.vehicle.findMany({ orderBy: { unitNumber: "asc" } });
  const out = [];
  for (const v of vehicles) {
    const [collected, events] = await Promise.all([
      prisma.serviceAssetRecord.aggregate({ where: { serviceRecord: { vehicleId: v.id, finishedAt: { gte: from, lt: to }, job: { status: { in: ["SUBMITTED", "COMPLETED"] } } } }, _sum: { gallonsPumped: true } }),
      prisma.disposalEvent.findMany({ where: { vehicleId: v.id, disposedAt: { gte: from, lt: to } }, orderBy: { disposedAt: "asc" } }),
    ]);
    const collectedGallons = collected._sum.gallonsPumped ?? 0;
    if (collectedGallons === 0 && events.length === 0) continue;
    const r = reconcile({
      openingLoadGallons: events[0]?.openingLoadGallons ?? 0,
      closingLoadGallons: events.at(-1)?.closingLoadGallons ?? 0,
      collectedGallons,
      disposedGallons: events.reduce((s, e) => s + e.gallons, 0),
      adjustmentsGallons: events.reduce((s, e) => s + e.adjustmentGallons, 0),
    });
    out.push({ vehicle: v, events: events.length, costCents: events.reduce((s, e) => s + e.totalCostCents, 0), ...r });
  }
  return out;
}

export const facilitySchema = z.object({
  name: z.string().trim().min(2).max(200),
  addressLine1: z.string().trim().min(3).max(200),
  city: z.string().trim().min(2).max(100),
  state: z.string().trim().length(2).toUpperCase(),
  postalCode: z.string().trim().regex(/^\d{5}(-\d{4})?$/),
  phone: z.string().trim().max(40).optional(),
  permitNumber: z.string().trim().max(80).optional(),
  acceptedWasteTypes: z.array(z.string()).default([]),
  ratePerGallon: z.string().optional(),
  status: z.enum(["ACTIVE", "INACTIVE"]).default("ACTIVE"),
  notes: z.string().trim().max(2000).optional(),
  vendorAccountNumber: z.string().trim().max(80).optional(),
  remitTo: z.string().trim().max(500).optional(),
  billingPhone: z.string().trim().max(40).optional(),
});

export async function upsertFacility(actor: Actor, id: string | null, input: z.infer<typeof facilitySchema>, wasteRates: Record<string, string> = {}) {
  if (!hasPermission(actor, "settings.write") && !hasPermission(actor, "disposal.write")) throw forbidden();
  const rate = input.ratePerGallon ? parseDollarRateToCentsString(input.ratePerGallon) : null;
  if (input.ratePerGallon && rate === null) throw badRequest("Enter a rate such as 0.06");
  // Prices per accepted waste type (dollars in, cents stored). None filled in = no per-waste prices.
  const byWaste: Record<string, string> = {};
  for (const w of input.acceptedWasteTypes) {
    const v = wasteRates[w];
    if (!v) continue;
    const c = parseDollarRateToCentsString(v);
    if (c === null) throw badRequest(`Enter the ${w.toLowerCase()} price like 0.17`);
    byWaste[w] = c;
  }
  const { ratePerGallon: _r, ...rest } = input;
  void _r;
  const data = { ...rest, phone: rest.phone || null, permitNumber: rest.permitNumber || null, notes: rest.notes || null, vendorAccountNumber: rest.vendorAccountNumber || null, remitTo: rest.remitTo || null, billingPhone: rest.billingPhone || null, ratePerGallonCents: rate ? new Prisma.Decimal(rate) : null, ratesByWaste: Object.keys(byWaste).length ? byWaste : Prisma.DbNull };
  return prisma.$transaction(async (tx) => {
    const f = id ? await tx.disposalFacility.update({ where: { id }, data }) : await tx.disposalFacility.create({ data });
    await audit(tx, { actorId: actor.userId, action: id ? "facility.update" : "facility.create", entityType: "DisposalFacility", entityId: f.id, after: data });
    return f;
  });
}
