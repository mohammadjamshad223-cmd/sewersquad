import "server-only";
import type Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { prisma } from "../db";
import type { Actor } from "../auth/session";
import { hasPermission } from "../authz/check";
import { customerScopeFor } from "../authz/scope";
import { globalSearch } from "../services/search";
import { companyTimeZone } from "../services/settings";
import { customerInvoices, customerLocations, customerUpcoming } from "../services/customer-portal";
import { listInvoices, listJobs } from "../api-v1/resources";
import { integrations } from "../env";
import { truckPositions } from "../integrations/tracki";
import { addDays, dateFromKey, formatWindow, isDateKey, todayKey } from "@/lib/dates";

/**
 * Pumpy's tools. All are read-only and run as the signed-in person: staff tools check that
 * person's permissions, customer tools only see that customer's own locations and invoices.
 */

type Tool = {
  def: Anthropic.Beta.BetaTool;
  /** Hidden when the person may not use it. */
  allowed: (actor: Actor) => boolean;
  run: (actor: Actor, input: unknown) => Promise<unknown>;
};

const dateKey = z.string().refine(isDateKey, "Use YYYY-MM-DD.");
const money = (cents: number | null | undefined) => (cents === null || cents === undefined ? null : `$${(cents / 100).toFixed(2)}`);
const can = (p: Parameters<typeof hasPermission>[1]) => (a: Actor) => a.kind === "STAFF" && hasPermission(a, p);

function schema(properties: Record<string, unknown>, required: string[] = []): Anthropic.Beta.BetaTool["input_schema"] {
  return { type: "object", properties, required, additionalProperties: false };
}

async function routeFor(date: string, where: { driverId?: string; driverName?: string }) {
  const jobs = await prisma.job.findMany({
    where: {
      isDemo: false,
      scheduledDate: dateFromKey(date),
      status: { notIn: ["CANCELLED"] },
      ...(where.driverId ? { driverId: where.driverId } : {}),
      ...(where.driverName ? { driver: { user: { name: { contains: where.driverName, mode: "insensitive" } } } } : {}),
    },
    include: {
      location: { select: { id: true, name: true, addressLine1: true, city: true, postalCode: true, siteContactName: true, siteContactPhone: true } },
      driver: { select: { user: { select: { name: true } } } },
      vehicle: { select: { unitNumber: true } },
    },
    orderBy: [{ driverId: "asc" }, { routeOrder: "asc" }, { windowStart: "asc" }],
    take: 80,
  });
  return {
    date,
    stops: jobs.map((j) => ({
      stop: j.routeOrder,
      job: j.jobNumber,
      link: `/admin/jobs/${j.id}`,
      location: j.location.name,
      address: `${j.location.addressLine1}, ${j.location.city} ${j.location.postalCode}`,
      site_contact: [j.location.siteContactName, j.location.siteContactPhone].filter(Boolean).join(" ") || null,
      window: formatWindow(j.windowStart, j.windowEnd) || null,
      service: j.serviceType.toLowerCase().replace(/_/g, " "),
      estimated_gallons: j.estimatedGallons,
      driver: j.driver?.user.name ?? "unassigned",
      truck: j.vehicle?.unitNumber ?? null,
      status: j.status.toLowerCase(),
    })),
  };
}

const STAFF_TOOLS: Tool[] = [
  {
    def: {
      name: "search_portal",
      description: "Search the portal by name, number, address, phone or email. Finds customers, service locations, invoices, manifests, jobs, drivers and trucks, each with a link. Use this first to find ids.",
      input_schema: schema({ query: { type: "string", description: "What to look for, e.g. 'Kennedy', 'INV-2026-0012', '77008'." } }, ["query"]),
    },
    allowed: (a) => a.kind === "STAFF",
    run: async (a, input) => {
      const { query } = z.object({ query: z.string().min(2).max(100) }).parse(input);
      return globalSearch(a, query, 6);
    },
  },
  {
    def: {
      name: "route_for_day",
      description: "The stops scheduled for one day, in route order, with driver, truck, address, time window and status. Defaults to today.",
      input_schema: schema({
        date: { type: "string", description: "YYYY-MM-DD. Omit for today." },
        driver_name: { type: "string", description: "Only this driver's stops (part of the name is fine)." },
      }),
    },
    allowed: can("jobs.read"),
    run: async (_a, input) => {
      const i = z.object({ date: dateKey.optional(), driver_name: z.string().max(80).optional() }).parse(input);
      return routeFor(i.date ?? todayKey(await companyTimeZone()), { driverName: i.driver_name });
    },
  },
  {
    def: {
      name: "customer_overview",
      description: "One customer's details: contacts, service locations with their traps, open balance, last and next service. Needs the customer id from search_portal.",
      input_schema: schema({ customer_id: { type: "string", description: "Customer (organization) id." } }, ["customer_id"]),
    },
    allowed: can("customers.read"),
    run: async (a, input) => {
      const { customer_id } = z.object({ customer_id: z.string().uuid() }).parse(input);
      const org = await prisma.organization.findFirst({
        where: { id: customer_id, deletedAt: null },
        include: {
          locations: { where: { deletedAt: null }, include: { assets: { where: { deletedAt: null }, select: { assetTag: true, type: true, customTypeLabel: true, capacityGallons: true } } }, take: 25 },
          contacts: { select: { name: true, title: true, email: true, phone: true }, take: 10 },
        },
      });
      if (!org) return { error: "No customer with that id." };
      const [last, next, open] = await Promise.all([
        prisma.job.findFirst({ where: { organizationId: org.id, status: { in: ["SUBMITTED", "COMPLETED"] } }, orderBy: { scheduledDate: "desc" }, select: { jobNumber: true, scheduledDate: true, id: true } }),
        prisma.job.findFirst({ where: { organizationId: org.id, status: { in: ["SCHEDULED", "ASSIGNED", "ACCEPTED"] } }, orderBy: { scheduledDate: "asc" }, select: { jobNumber: true, scheduledDate: true, id: true } }),
        hasPermission(a, "invoices.read") ? prisma.invoice.aggregate({ where: { organizationId: org.id, status: { in: ["SENT", "VIEWED", "PARTIALLY_PAID", "OVERDUE"] } }, _sum: { balanceCents: true }, _count: true }) : null,
      ]);
      return {
        name: org.name,
        link: `/admin/customers/${org.id}`,
        account_number: org.accountNumber,
        phone: org.primaryPhone,
        email: org.primaryEmail,
        status: org.status.toLowerCase(),
        contacts: org.contacts,
        locations: org.locations.map((l) => ({
          name: l.name,
          link: `/admin/locations/${l.id}`,
          address: `${l.addressLine1}, ${l.city} ${l.postalCode}`,
          traps: l.assets.map((t) => ({ tag: t.assetTag, type: t.customTypeLabel ?? t.type.toLowerCase().replace(/_/g, " "), capacity_gallons: t.capacityGallons })),
        })),
        last_service: last ? { job: last.jobNumber, date: last.scheduledDate.toISOString().slice(0, 10), link: `/admin/jobs/${last.id}` } : null,
        next_service: next ? { job: next.jobNumber, date: next.scheduledDate.toISOString().slice(0, 10), link: `/admin/jobs/${next.id}` } : null,
        open_balance: open ? { amount: money(open._sum.balanceCents ?? 0), invoices: open._count } : "no access",
      };
    },
  },
  {
    def: {
      name: "list_jobs",
      description: "Jobs by scheduled date range and/or customer, newest first, with gallons, price and invoice status. status filters by invoice: paid, unpaid or overdue.",
      input_schema: schema({
        from: { type: "string", description: "YYYY-MM-DD" },
        to: { type: "string", description: "YYYY-MM-DD" },
        customer_id: { type: "string" },
        status: { type: "string", enum: ["paid", "unpaid", "overdue"] },
      }),
    },
    allowed: can("jobs.read"),
    run: async (_a, input) => {
      const i = z.object({ from: dateKey.optional(), to: dateKey.optional(), customer_id: z.string().uuid().optional(), status: z.enum(["paid", "unpaid", "overdue"]).optional() }).parse(input);
      const tz = await companyTimeZone();
      const page = await listJobs({ ...i, page: 1, limit: 25, today: todayKey(tz), tz });
      return { total: page.total, shown: page.data.length, jobs: (page.data as { id: string }[]).map((j) => ({ ...j, link: `/admin/jobs/${j.id}` })) };
    },
  },
  {
    def: {
      name: "list_invoices",
      description: "Invoices by issue date range, customer and payment status (paid, unpaid, overdue), newest first.",
      input_schema: schema({
        from: { type: "string", description: "YYYY-MM-DD" },
        to: { type: "string", description: "YYYY-MM-DD" },
        customer_id: { type: "string" },
        status: { type: "string", enum: ["paid", "unpaid", "overdue"] },
      }),
    },
    allowed: can("invoices.read"),
    run: async (_a, input) => {
      const i = z.object({ from: dateKey.optional(), to: dateKey.optional(), customer_id: z.string().uuid().optional(), status: z.enum(["paid", "unpaid", "overdue"]).optional() }).parse(input);
      const tz = await companyTimeZone();
      const page = await listInvoices({ ...i, page: 1, limit: 25, today: todayKey(tz), tz });
      return { total: page.total, shown: page.data.length, invoices: (page.data as { id: string }[]).map((v) => ({ ...v, link: `/admin/invoices/${v.id}` })) };
    },
  },
  {
    def: {
      name: "find_documents",
      description: "Find stored files (manifests, invoices PDFs, disposal tickets, permits, contracts, photos, proposals, service reports) by title, customer or location name. Returns open/download links.",
      input_schema: schema({
        query: { type: "string", description: "Words in the title, or the customer / location name." },
        type: { type: "string", enum: ["MANIFEST", "MANIFEST_OFFICIAL", "INVOICE", "RECEIPT", "DISPOSAL_TICKET", "DISPOSAL_INVOICE", "SERVICE_PHOTO", "CONTRACT", "AGREEMENT", "PERMIT", "INSPECTION", "PROPOSAL", "SERVICE_REPORT", "OTHER"] },
      }, ["query"]),
    },
    allowed: can("documents.read"),
    run: async (_a, input) => {
      const i = z.object({ query: z.string().min(2).max(100), type: z.string().optional() }).parse(input);
      const ci = { contains: i.query, mode: "insensitive" as const };
      const docs = await prisma.document.findMany({
        where: {
          deletedAt: null,
          ...(i.type ? { type: i.type as never } : {}),
          OR: [{ title: ci }, { organization: { name: ci } }, { location: { name: ci } }, { manifest: { manifestNumber: ci } }, { invoice: { invoiceNumber: ci } }],
        },
        include: { organization: { select: { name: true } }, location: { select: { name: true } } },
        orderBy: { createdAt: "desc" },
        take: 12,
      });
      return docs.map((d) => ({ title: d.title, type: d.type.toLowerCase(), customer: d.organization?.name ?? null, location: d.location?.name ?? null, added: d.createdAt.toISOString().slice(0, 10), open: `/api/documents/${d.id}` }));
    },
  },
  {
    def: {
      name: "truck_locations",
      description: "Where the trucks are right now (live GPS from Tracki), with a Google Maps link and when the position was last updated.",
      input_schema: schema({}),
    },
    allowed: (a) => can("fleet.read")(a) && integrations.tracki(),
    run: async () => {
      const trucks = await truckPositions();
      if (trucks.length === 0) return { message: "No live truck positions yet (Tracki may not be connected in Settings → Integrations)." };
      return trucks.map((t) => ({ truck: t.name, maps: `https://www.google.com/maps?q=${t.lat},${t.lng}`, updated: t.fixAt, speed_mph: t.speedMph, page: "/admin/truck-location" }));
    },
  },
];

const DRIVER_TOOLS: Tool[] = [
  {
    def: {
      name: "my_route",
      description: "The signed-in driver's own stops for a day, in route order. Defaults to today.",
      input_schema: schema({ date: { type: "string", description: "YYYY-MM-DD. Omit for today." } }),
    },
    allowed: (a) => Boolean(a.driverId),
    run: async (a, input) => {
      const i = z.object({ date: dateKey.optional() }).parse(input);
      const tz = await companyTimeZone();
      const today = todayKey(tz);
      const date = i.date ?? today;
      if (date < addDays(today, -7) || date > addDays(today, 14)) return { error: "Pick a day within a week back or two weeks ahead." };
      const r = await routeFor(date, { driverId: a.driverId! });
      return { ...r, stops: r.stops.map((s) => ({ ...s, link: s.link.replace("/admin/jobs/", "/driver/jobs/") })) };
    },
  },
];

const CUSTOMER_TOOLS: Tool[] = [
  {
    def: { name: "my_upcoming_services", description: "This customer's upcoming scheduled services (all their locations).", input_schema: schema({}) },
    allowed: (a) => a.kind === "CUSTOMER",
    run: async (a) => {
      const scope = await customerScopeFor(a);
      const { items, total } = await customerUpcoming(scope.locationIds, 1, 10);
      return { total, services: items.map((j) => ({ date: j.scheduledDate.toISOString().slice(0, 10), window: formatWindow(j.windowStart, j.windowEnd) || null, location: j.location.name, service: j.serviceType.toLowerCase().replace(/_/g, " "), status: j.status.toLowerCase(), confirmed: j.confirmedByOffice })), page: "/customer/services" };
    },
  },
  {
    def: { name: "my_open_invoices", description: "This customer's unpaid invoices and balances.", input_schema: schema({}) },
    allowed: (a) => a.kind === "CUSTOMER",
    run: async (a) => {
      const scope = await customerScopeFor(a);
      const r = await customerInvoices(scope, null, { page: 1, status: "OPEN" }, 15);
      return { invoices: r.items.map((v) => ({ number: v.invoiceNumber, total: money(v.totalCents), balance: money(v.balanceCents), due: v.dueDate?.toISOString().slice(0, 10) ?? null, status: v.status.toLowerCase(), link: `/customer/invoices/${v.id}` })), pay_page: "/customer/invoices" };
    },
  },
  {
    def: { name: "my_locations", description: "This customer's service locations.", input_schema: schema({}) },
    allowed: (a) => a.kind === "CUSTOMER",
    run: async (a) => {
      const scope = await customerScopeFor(a);
      const locs = await customerLocations(scope);
      return (locs as { id: string; name: string; city?: string }[]).map((l) => ({ name: l.name, city: l.city ?? null, link: `/customer/locations/${l.id}` }));
    },
  },
];

const ALL = [...STAFF_TOOLS, ...DRIVER_TOOLS, ...CUSTOMER_TOOLS];

export function toolsFor(actor: Actor) {
  return ALL.filter((t) => t.allowed(actor));
}

/** Runs one tool call. Errors come back as text for the model, never thrown. */
export async function runTool(actor: Actor, name: string, input: unknown): Promise<{ content: string; isError: boolean }> {
  const tool = toolsFor(actor).find((t) => t.def.name === name);
  if (!tool) return { content: `Unknown tool ${name}.`, isError: true };
  try {
    const out = await tool.run(actor, input);
    return { content: JSON.stringify(out).slice(0, 40_000), isError: false };
  } catch (err) {
    if (err instanceof z.ZodError) return { content: `Invalid input: ${err.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}`, isError: true };
    return { content: "That lookup failed. Try a different search.", isError: true };
  }
}
