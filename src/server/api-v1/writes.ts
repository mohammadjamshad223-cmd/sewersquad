import "server-only";
import { z } from "zod";
import { prisma } from "../db";
import { badRequest, conflict, notFound } from "../errors";
import type { Actor } from "../auth/session";
import { assetSchema, contactSchema, createAsset, createLocation, createOrganization, locationSchema, organizationSchema, updateOrganization, upsertContact } from "../services/customers";
import { cancelJob, jobSchema, rescheduleJob, scheduleService } from "../services/jobs";
import { createLead, leadSchema } from "../services/leads";
import { addBusinesses, createCallList } from "../services/call-lists";
import { companyTimeZone } from "../services/settings";
import { isDateKey, todayKey } from "@/lib/dates";
import { listCustomers } from "./resources";
import { day } from "./core";

/**
 * Write side of the agent API. Requests use snake_case and lowercase enum values; each one is
 * mapped onto the same service functions (validation, numbering, audit log) the admin screens use.
 */

const lower = <T extends string>(values: readonly [T, ...T[]]) =>
  z.enum(values.map((v) => v.toLowerCase()) as [string, ...string[]], { errorMap: () => ({ message: `Use one of: ${values.map((v) => v.toLowerCase()).join(", ")}.` }) }).transform((v) => v.toUpperCase() as T);

const ORG_TYPES = ["RESTAURANT_GROUP", "RESTAURANT", "HOTEL", "HOSPITAL", "SCHOOL", "GROCERY", "INSTITUTIONAL", "OTHER"] as const;
const SERVICE_TYPES = ["GREASE_TRAP_PUMPING", "INTERCEPTOR_PUMPING", "SEPTIC_PUMPING", "GRIT_TRAP_CLEANING", "LINT_TRAP_CLEANING", "LIFT_STATION_SERVICE", "HYDRO_JETTING", "LINE_CLEANING", "INSPECTION", "OTHER"] as const;
const TRAP_TYPES = ["GREASE_TRAP", "GREASE_INTERCEPTOR", "SEPTIC_TANK", "GRIT_TRAP", "LINT_TRAP", "LIFT_STATION", "OTHER"] as const;
const str = (max: number) => z.string().trim().max(max);
const date = z.string().refine(isDateKey, "Use YYYY-MM-DD.");
const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Use HH:MM (24-hour).");

/** Run a service schema on mapped input; its messages come back as a 400, not a crash. */
function parse<S extends z.ZodTypeAny>(schema: S, input: unknown): z.infer<S> {
  const r = schema.safeParse(input);
  if (!r.success) throw badRequest(r.error.issues.map((i) => `${i.path.join(".") || "body"}: ${i.message}`).join(" "));
  return r.data;
}

// ── Inputs ───────────────────────────────────────────────────────────────────

const trapInput = z.object({
  type: lower(TRAP_TYPES),
  capacity_gallons: z.number().int().min(1).max(100_000),
  placement: lower(["INDOOR", "OUTDOOR"] as const).default("outdoor" as never),
  name: str(120).optional(),
  notes: str(4000).optional(),
}).strict();

export const locationInput = z.object({
  name: str(200).optional(),
  address_line1: str(200),
  address_line2: str(200).optional(),
  city: str(100),
  state: str(2).default("TX"),
  zip: str(10),
  site_contact_name: str(200).optional(),
  site_contact_phone: str(40).optional(),
  site_contact_email: str(200).optional(),
  access_instructions: str(4000).optional(),
  window_start: time.optional(),
  window_end: time.optional(),
  manifest_fee: lower(["NONE", "STANDARD", "CITY_OF_HOUSTON", "WAIVED"] as const).optional(),
  traps: z.array(trapInput).max(20).default([]),
}).strict();

export const contactInput = z.object({
  name: str(200),
  title: str(120).optional(),
  email: str(200).optional(),
  phone: str(40).optional(),
  location_id: z.string().uuid().optional(),
  primary: z.boolean().optional(),
  receives_invoices: z.boolean().optional(),
  receives_reminders: z.boolean().optional(),
  sms_opt_in: z.boolean().optional(),
  sms_opt_in_source: str(200).optional(),
}).strict();

const customerFields = {
  name: str(200),
  type: lower(ORG_TYPES).optional(),
  email: str(200).optional(),
  phone: str(40).optional(),
  website: str(200).optional(),
  notes: str(4000).optional(),
};

export const customerCreateInput = z.object({
  ...customerFields,
  billing: lower(["CONSOLIDATED", "PER_LOCATION"] as const).optional(),
  contact: contactInput.optional(),
  location: locationInput.optional(),
  allow_duplicate: z.boolean().optional(),
}).strict();

export const customerUpdateInput = z.object({ ...customerFields, name: customerFields.name.optional() }).strict();

export const jobCreateInput = z.object({
  location_id: z.string().uuid(),
  service_type: lower(SERVICE_TYPES),
  date,
  type: lower(["ONE_TIME", "RECURRING", "EMERGENCY"] as const).default("one_time" as never),
  interval_days: z.number().int().min(7).max(730).optional(),
  pricing: lower(["PER_GALLON", "FLAT_RATE"] as const).optional(),
  price: z.union([z.number().positive(), z.string().trim().min(1)]).optional(),
  window_start: time.optional(),
  window_end: time.optional(),
  estimated_gallons: z.number().int().min(0).max(100_000).optional(),
  priority: lower(["NORMAL", "HIGH", "EMERGENCY"] as const).optional(),
  instructions: str(4000).optional(),
  internal_notes: str(4000).optional(),
}).strict();

export const rescheduleInput = z.object({ date, window_start: time.optional(), window_end: time.optional(), reason: str(500).min(3, "Say why it's being rescheduled.") }).strict();
export const cancelInput = z.object({ reason: str(500).min(3, "Say why it's being cancelled.") }).strict();

export const leadInput = z.object({
  name: str(200).optional(),
  company: str(200).optional(),
  email: str(200).optional(),
  phone: str(40).optional(),
  source: z.enum(["phone", "website", "referral", "email", "other"]).optional(),
  message: str(5000).optional(),
}).strict();

// ── Handlers ─────────────────────────────────────────────────────────────────

async function customerById(id: string) {
  const tz = await companyTimeZone();
  const { data } = await listCustomers({ customer_id: id, page: 1, limit: 1, tz, today: todayKey(tz) });
  if (!data[0]) throw notFound("Customer not found.");
  return data[0];
}

async function addLocation(actor: Actor, organizationId: string, orgName: string, l: z.infer<typeof locationInput>) {
  const loc = await createLocation(actor, organizationId, parse(locationSchema, {
    name: l.name || orgName,
    addressLine1: l.address_line1,
    addressLine2: l.address_line2,
    city: l.city,
    state: l.state,
    postalCode: l.zip,
    siteContactName: l.site_contact_name,
    siteContactPhone: l.site_contact_phone,
    siteContactEmail: l.site_contact_email,
    accessInstructions: l.access_instructions,
    defaultWindowStart: l.window_start,
    defaultWindowEnd: l.window_end,
    manifestFee: l.manifest_fee,
  }));
  for (const t of l.traps) {
    await createAsset(actor, loc.id, parse(assetSchema, { type: t.type, name: t.name, capacityGallons: t.capacity_gallons, placement: t.placement, notes: t.notes }));
  }
  return loc;
}

async function addContact(actor: Actor, organizationId: string, c: z.infer<typeof contactInput>) {
  await upsertContact(actor, organizationId, null, parse(contactSchema, {
    name: c.name,
    title: c.title,
    email: c.email,
    phone: c.phone,
    locationId: c.location_id,
    isPrimary: c.primary,
    receivesInvoices: c.receives_invoices,
    receivesReminders: c.receives_reminders,
    smsOptIn: c.sms_opt_in,
    smsOptInSource: c.sms_opt_in_source,
  }));
}

export async function apiCreateCustomer(actor: Actor, b: z.infer<typeof customerCreateInput>) {
  if (!b.allow_duplicate) {
    const same = await prisma.organization.findFirst({ where: { deletedAt: null, isDemo: false, name: { equals: b.name.trim(), mode: "insensitive" } }, select: { id: true } });
    if (same) throw conflict(`A customer named "${b.name.trim()}" already exists (id ${same.id}). Use that id, or send "allow_duplicate": true to add another.`);
  }
  const org = await createOrganization(actor, parse(organizationSchema, { name: b.name, type: b.type ?? "RESTAURANT", billingMode: b.billing ?? "CONSOLIDATED", primaryEmail: b.email, primaryPhone: b.phone, website: b.website, notes: b.notes }));
  if (b.location) await addLocation(actor, org.id, org.name, b.location);
  if (b.contact) await addContact(actor, org.id, { primary: true, receives_invoices: true, receives_reminders: true, ...b.contact });
  return { status: 201, data: await customerById(org.id) };
}

export async function apiUpdateCustomer(actor: Actor, b: z.infer<typeof customerUpdateInput>, id: string) {
  const o = await prisma.organization.findFirst({ where: { id, deletedAt: null } });
  if (!o) throw notFound("Customer not found.");
  await updateOrganization(actor, id, parse(organizationSchema, {
    name: b.name ?? o.name,
    type: b.type ?? o.type,
    billingMode: o.billingMode,
    primaryEmail: b.email ?? o.primaryEmail ?? undefined,
    primaryPhone: b.phone ?? o.primaryPhone ?? undefined,
    website: b.website ?? o.website ?? undefined,
    notes: b.notes ?? o.notes ?? undefined,
    accountRepId: o.accountRepId ?? undefined,
  }));
  return { data: await customerById(id) };
}

export async function apiAddLocation(actor: Actor, b: z.infer<typeof locationInput>, customerId: string) {
  const o = await prisma.organization.findFirst({ where: { id: customerId, deletedAt: null }, select: { name: true } });
  if (!o) throw notFound("Customer not found.");
  const loc = await addLocation(actor, customerId, o.name, b);
  return { status: 201, data: { id: loc.id, customer: await customerById(customerId) } };
}

export async function apiAddContact(actor: Actor, b: z.infer<typeof contactInput>, customerId: string) {
  if (!(await prisma.organization.count({ where: { id: customerId, deletedAt: null } }))) throw notFound("Customer not found.");
  await addContact(actor, customerId, b);
  return { status: 201, data: await customerById(customerId) };
}

async function jobSummary(id: string) {
  const j = await prisma.job.findUniqueOrThrow({ where: { id }, select: { id: true, jobNumber: true, scheduledDate: true, status: true, planId: true, locationId: true, organizationId: true } });
  return { id: j.id, number: j.jobNumber, date: day(j.scheduledDate), status: j.status.toLowerCase(), customer_id: j.organizationId, location_id: j.locationId, recurring: Boolean(j.planId) };
}

export async function apiCreateJob(actor: Actor, b: z.infer<typeof jobCreateInput>) {
  if (b.type === "RECURRING" && !b.interval_days) throw badRequest("interval_days: say how often recurring service repeats, e.g. 90.");
  const id = await scheduleService(actor, parse(jobSchema, {
    locationId: b.location_id,
    serviceType: b.service_type,
    type: b.type,
    intervalDays: b.interval_days,
    pricingModel: b.pricing,
    priority: b.priority ?? (b.type === "EMERGENCY" ? "EMERGENCY" : undefined),
    scheduledDate: b.date,
    windowStart: b.window_start,
    windowEnd: b.window_end,
    estimatedGallons: b.estimated_gallons,
    instructions: b.instructions,
    internalNotes: b.internal_notes,
    quotedPrice: b.price === undefined ? undefined : String(b.price),
  }));
  if (!id) throw badRequest("The service plan was saved but no visit could be scheduled from that date.");
  return { status: 201, data: await jobSummary(id) };
}

export async function apiRescheduleJob(actor: Actor, b: z.infer<typeof rescheduleInput>, id: string) {
  await rescheduleJob(actor, id, { date: b.date, windowStart: b.window_start ?? null, windowEnd: b.window_end ?? null, reason: b.reason });
  return { data: await jobSummary(id) };
}

export async function apiCancelJob(actor: Actor, b: z.infer<typeof cancelInput>, id: string) {
  await cancelJob(actor, id, b.reason);
  return { data: await jobSummary(id) };
}

export async function apiCreateLead(actor: Actor, b: z.infer<typeof leadInput>) {
  const lead = await createLead(actor, parse(leadSchema, { ...b, source: b.source ?? "other" }));
  return { status: 201, data: { id: lead.id, number: lead.leadNumber, status: lead.status.toLowerCase() } };
}

const businessInput = z.object({
  name: str(200).min(1),
  contact_name: str(200).optional(),
  phone: str(40).optional(),
  email: str(200).optional(),
  address: str(300).optional(),
  website: str(300).optional(),
  notes: str(2000).optional(),
}).strict();
const toBusiness = (b: z.infer<typeof businessInput>) => ({ businessName: b.name, contactName: b.contact_name, phone: b.phone, email: b.email, address: b.address, website: b.website, notes: b.notes });

export const leadListInput = z.object({ name: str(120).min(2), notes: str(2000).optional(), businesses: z.array(businessInput).min(1).max(500) }).strict();
export const leadListAddInput = z.object({ businesses: z.array(businessInput).min(1).max(500) }).strict();

export async function apiCreateLeadList(actor: Actor, b: z.infer<typeof leadListInput>) {
  const r = await createCallList(actor, { name: b.name, notes: b.notes, businesses: b.businesses.map(toBusiness) }, "api");
  return { status: 201, data: { id: r.id, added: r.added, skipped_duplicates: r.skipped } };
}

export async function apiAddToLeadList(actor: Actor, b: z.infer<typeof leadListAddInput>, id: string) {
  const r = await addBusinesses(actor, id, b.businesses.map(toBusiness));
  return { status: 201, data: { id, added: r.added, skipped_duplicates: r.skipped } };
}
