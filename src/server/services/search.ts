import "server-only";
import { prisma } from "../db";
import type { Actor } from "../auth/session";
import { hasPermission } from "../authz/check";
import { formatDateKey } from "@/lib/dates";

export type SearchRow = { href: string; title: string; sub: string; status?: { kind: "invoice" | "manifest" | "job"; value: string } };
export type SearchGroup = { title: string; rows: SearchRow[] };

/**
 * Search across customers, locations, invoices, manifests, jobs, drivers and trucks, limited to
 * what this staff member may see. Invoices and jobs also match by customer or location name.
 */
export async function globalSearch(actor: Actor, raw: string, take = 8): Promise<SearchGroup[]> {
  const q = raw.trim().slice(0, 100);
  if (q.length < 2) return [];
  const ci = { contains: q, mode: "insensitive" as const };
  const digits = q.replace(/\D/g, "");
  const can = (p: Parameters<typeof hasPermission>[1]) => hasPermission(actor, p);
  const [orgs, locs, invoices, manifests, jobs, drivers, trucks] = await Promise.all([
    can("customers.read") ? prisma.organization.findMany({ where: { deletedAt: null, OR: [{ name: ci }, { accountNumber: ci }, { primaryEmail: ci }, ...(digits.length >= 4 ? [{ primaryPhone: { contains: digits.slice(-4) } }] : [])] }, orderBy: { name: "asc" }, take }) : [],
    can("customers.read") ? prisma.serviceLocation.findMany({ where: { deletedAt: null, OR: [{ name: ci }, { addressLine1: ci }, { code: ci }, { postalCode: { startsWith: q } }, ...(digits.length >= 4 ? [{ siteContactPhone: { contains: digits.slice(-4) } }] : [])] }, include: { organization: { select: { name: true } } }, orderBy: { name: "asc" }, take }) : [],
    can("invoices.read") ? prisma.invoice.findMany({ where: { OR: [{ invoiceNumber: ci }, { poNumber: ci }, { organization: { name: ci } }, { serviceLocation: { name: ci } }] }, include: { organization: { select: { name: true } }, serviceLocation: { select: { name: true } } }, orderBy: { createdAt: "desc" }, take }) : [],
    can("manifests.read") ? prisma.manifest.findMany({ where: { manifestNumber: ci }, include: { location: { select: { name: true } } }, take }) : [],
    can("jobs.read") ? prisma.job.findMany({ where: { OR: [{ jobNumber: ci }, { location: { name: ci } }] }, include: { location: { select: { name: true } } }, orderBy: { scheduledDate: "desc" }, take }) : [],
    can("fleet.read") ? prisma.driver.findMany({ where: { OR: [{ user: { name: ci } }, { employeeNumber: ci }] }, include: { user: { select: { name: true } } }, take }) : [],
    can("fleet.read") ? prisma.vehicle.findMany({ where: { OR: [{ unitNumber: ci }, { vin: ci }, { licensePlate: ci }] }, take }) : [],
  ]);
  return [
    { title: "Customers", rows: orgs.map((o) => ({ href: `/admin/customers/${o.id}`, title: o.name, sub: [o.accountNumber, o.primaryPhone].filter(Boolean).join(" · ") })) },
    { title: "Service locations", rows: locs.map((l) => ({ href: `/admin/locations/${l.id}`, title: l.name, sub: `${l.addressLine1}, ${l.city} · ${l.organization.name}` })) },
    { title: "Invoices", rows: invoices.map((i) => ({ href: `/admin/invoices/${i.id}`, title: i.invoiceNumber, sub: [i.organization.name, i.serviceLocation?.name].filter(Boolean).join(" · "), status: { kind: "invoice" as const, value: i.status } })) },
    { title: "Manifests", rows: manifests.map((m) => ({ href: `/admin/manifests/${m.id}`, title: m.manifestNumber, sub: `${m.location.name} · ${formatDateKey(m.serviceDate)}`, status: { kind: "manifest" as const, value: m.status } })) },
    { title: "Jobs", rows: jobs.map((j) => ({ href: `/admin/jobs/${j.id}`, title: j.jobNumber, sub: `${j.location.name} · ${formatDateKey(j.scheduledDate)}`, status: { kind: "job" as const, value: j.status } })) },
    { title: "Drivers", rows: drivers.map((d) => ({ href: `/admin/drivers/${d.id}`, title: d.user.name, sub: d.employeeNumber ?? "" })) },
    { title: "Trucks", rows: trucks.map((v) => ({ href: `/admin/fleet/${v.id}`, title: v.unitNumber, sub: [v.licensePlate, v.vin].filter(Boolean).join(" · ") })) },
  ].filter((g) => g.rows.length > 0);
}
