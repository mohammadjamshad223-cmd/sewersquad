import { NextResponse } from "next/server";
import { env } from "@/server/env";

export const dynamic = "force-dynamic";

/**
 * GET /api/v1/openapi.json — public description of the agent API, so AI tools (custom GPT
 * actions, agent frameworks, MCP bridges) can load every endpoint at once. Contains no data.
 */
const s = (description?: string, extra: Record<string, unknown> = {}) => ({ type: "string", ...(description ? { description } : {}), ...extra });
const e = (values: string[], description?: string) => s(description, { enum: values });
const int = (description?: string) => ({ type: "integer", ...(description ? { description } : {}) });
const bool = (description?: string) => ({ type: "boolean", ...(description ? { description } : {}) });
const obj = (properties: Record<string, unknown>, required: string[] = []) => ({ type: "object", additionalProperties: false, properties, ...(required.length ? { required } : {}) });
const date = s("YYYY-MM-DD", { format: "date" });
const time = s("HH:MM, 24-hour");

const trap = obj({ type: e(["grease_trap", "grease_interceptor", "septic_tank", "grit_trap", "lint_trap", "lift_station", "other"]), capacity_gallons: int(), placement: e(["indoor", "outdoor"]), name: s(), notes: s() }, ["type", "capacity_gallons"]);
const location = obj({
  name: s("Defaults to the customer's name."), address_line1: s(), address_line2: s(), city: s(), state: s("2-letter code; defaults to TX."), zip: s(),
  site_contact_name: s(), site_contact_phone: s(), site_contact_email: s(), access_instructions: s(), window_start: time, window_end: time,
  manifest_fee: e(["none", "standard", "city_of_houston", "waived"]), traps: { type: "array", items: trap, description: "Traps/tanks at this address. Recurring service needs at least one." },
}, ["address_line1", "city", "zip"]);
const contact = obj({
  name: s(), title: s(), email: s(), phone: s(), location_id: s("Tie the contact to one location."), primary: bool(), receives_invoices: bool(), receives_reminders: bool(),
  sms_opt_in: bool("Only when the person agreed to texts."), sms_opt_in_source: s("How they agreed, e.g. \"Verbal, on the phone 12/9\". Required with sms_opt_in."),
}, ["name"]);
const business = obj({ name: s("Business name"), contact_name: s(), phone: s(), email: s(), address: s(), website: s(), notes: s("Why they're a good prospect.") }, ["name"]);
const sitePage = (required: string[]) => obj({
  title: s("The headline (H1), 5-140 characters."),
  slug: s("lowercase-words-with-dashes, max 90. Defaults to the title. Becomes /resources/<slug>."),
  meta_title: s("Google title, max 70. Defaults to \"<title> | Sewer Squad\"."),
  meta_description: s("Google description, 50-170 characters."),
  body: s("The article in simple Markdown, 200-60000 characters: '## ' and '### ' headings, '- ' or '1. ' lists, blank lines between paragraphs, [text](/path) links. Other formatting is removed."),
  faqs: { type: "array", maxItems: 15, items: obj({ q: s(), a: s() }, ["q", "a"]), description: "Shown on the page and marked up for Google." },
  hero_image: e(["/jobs/team-and-fleet.webp", "/jobs/hose-into-interceptor.webp", "/jobs/interceptor-pump-topdown.webp", "/jobs/open-trap-lid-off.webp", "/jobs/scraping-open-trap.webp", "/jobs/grease-trap-interior-detail.webp", "/jobs/hose-across-lot.webp", "/jobs/night-emergency-service.webp", "/svc_grease_trap_hero.webp", "/svc_grit_trap_hero.webp", "/svc_lint_trap_hero.webp", "/svc_septic_hero.webp", "/svc_hydro_jetting_hero.webp", "/svc_maintenance_hero.webp", "/svc_pipe_camera_hero.webp"], "Header photo. Defaults to the team and fleet photo."),
  cta: s("Closing call-to-action sentence, max 300."),
  published: bool("Default true. false saves it hidden."),
}, required);
const customerFields = { name: s(), type: e(["restaurant_group", "restaurant", "hotel", "hospital", "school", "grocery", "institutional", "other"]), email: s(), phone: s(), website: s(), notes: s() };

const listParams = [
  { name: "from", in: "query", schema: date }, { name: "to", in: "query", schema: date },
  { name: "status", in: "query", schema: e(["paid", "unpaid", "overdue"]) },
  { name: "customer_id", in: "query", schema: s() },
  { name: "page", in: "query", schema: int() }, { name: "limit", in: "query", schema: int("Max 200, default 50.") },
];
const idParam = [{ name: "id", in: "path", required: true, schema: s() }];
const body = (schema: unknown) => ({ required: true, content: { "application/json": { schema } } });
const ok = (description: string) => ({ description, content: { "application/json": { schema: { type: "object" } } } });
const errors = { 400: { description: "Invalid fields (see message/details)" }, 401: { description: "Missing or wrong key" }, 403: { description: "Read-only key, or not allowed" }, 404: { description: "Not found" }, 409: { description: "Conflict, e.g. the customer already exists" }, 429: { description: "Over 60 requests/minute" } };
const list = (summary: string) => ({ get: { summary, parameters: listParams, responses: { 200: ok("A page: {data, page, limit, total, has_more}"), ...errors } } });
const write = (summary: string, schema: unknown, params?: unknown[]) => ({ summary, ...(params ? { parameters: params } : {}), requestBody: body(schema), responses: { 200: ok("Done: {data}"), 201: ok("Created: {data}"), ...errors } });

export async function GET() {
  const spec = {
    openapi: "3.1.0",
    info: {
      title: "Sewer Squad agent API",
      version: "1.2",
      description: "Read business data and add or change customers, locations, contacts, jobs, leads, daily lead (call) lists and pages on the public website. Money is in US dollars. Writes need a \"Read & write\" key from Settings → Integrations. Nothing can be deleted (website pages can be unpublished), and invoices and payments are read-only.",
    },
    servers: [{ url: `${env().APP_URL.replace(/\/$/, "")}/api/v1` }],
    components: { securitySchemes: { key: { type: "http", scheme: "bearer" } } },
    security: [{ key: [] }],
    paths: {
      "/customers": {
        ...list("List customers (with their locations and ids)"),
        post: write("Add a customer, optionally with its first location (and traps) and main contact. Refuses a duplicate name unless allow_duplicate is true.", obj({ ...customerFields, billing: e(["consolidated", "per_location"]), contact, location, allow_duplicate: bool() }, ["name"])),
      },
      "/customers/{id}": { patch: write("Change a customer's details. Send only the fields to change.", obj(customerFields), idParam) },
      "/customers/{id}/locations": { post: write("Add a service address (and its traps) to a customer.", location, idParam) },
      "/customers/{id}/contacts": { post: write("Add a contact person to a customer.", contact, idParam) },
      "/jobs": {
        ...list("List jobs"),
        post: write("Schedule service at a location. type=recurring sets up repeating service every interval_days (the location needs a trap).", obj({
          location_id: s(), service_type: e(["grease_trap_pumping", "interceptor_pumping", "septic_pumping", "grit_trap_cleaning", "lint_trap_cleaning", "lift_station_service", "hydro_jetting", "line_cleaning", "inspection", "other"]),
          date, type: e(["one_time", "recurring", "emergency"]), interval_days: int("For recurring, e.g. 90."), pricing: e(["per_gallon", "flat_rate"]),
          price: s("Dollars, e.g. \"350\" flat or \"0.89\" per gallon."), window_start: time, window_end: time, estimated_gallons: int(),
          priority: e(["normal", "high", "emergency"]), instructions: s("Shown to the driver."), internal_notes: s("Office only."),
        }, ["location_id", "service_type", "date"])),
      },
      "/jobs/{id}/reschedule": { post: write("Move a visit to another date.", obj({ date, window_start: time, window_end: time, reason: s() }, ["date", "reason"]), idParam) },
      "/jobs/{id}/cancel": { post: write("Cancel a visit.", obj({ reason: s() }, ["reason"]), idParam) },
      "/leads": { post: write("Add a sales lead (at least a name, company, phone or email).", obj({ name: s(), company: s(), email: s(), phone: s(), source: e(["phone", "website", "referral", "email", "other"]), message: s() })) },
      "/lead-lists": {
        ...list("List lead (call) lists, newest first, with each business and its call result: not_called, answered, no_answer, voicemail, call_back, interested, not_interested, wrong_number"),
        post: write("Add today's list of businesses to call. Duplicates (same phone or name) are skipped.", obj({ name: s("e.g. \"Heights restaurants – Dec 9\""), notes: s(), businesses: { type: "array", maxItems: 500, items: business } }, ["name", "businesses"])),
      },
      "/lead-lists/{id}/businesses": { post: write("Add more businesses to an existing lead list.", obj({ businesses: { type: "array", maxItems: 500, items: business } }, ["businesses"]), idParam) },
      "/site-pages": {
        get: { summary: "List the pages added to the public website (newest first), with their ids and live URLs.", parameters: listParams.filter((p) => p.name === "page" || p.name === "limit"), responses: { 200: ok("A page: {data, page, limit, total, has_more}"), ...errors } },
        post: write("Publish a new page on the website at https://www.sewersquadservices.com/resources/<slug>. Needs a read & write key whose creator may publish website pages. It appears in the sitemap and the guides list right away.", sitePage(["title", "meta_description", "body"])),
      },
      "/site-pages/{id}": { patch: write("Change a website page. Send only the fields to change; published:false takes it off the website.", sitePage([]), idParam) },
      "/invoices": list("List invoices (read-only)"),
      "/payments": list("List payments (read-only)"),
    },
  };
  return NextResponse.json(spec, { headers: { "Cache-Control": "public, max-age=300", "Access-Control-Allow-Origin": "*" } });
}
