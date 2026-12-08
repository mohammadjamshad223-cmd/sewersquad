import { writeEndpoint } from "@/server/api-v1/core";
import { apiCreateLead, leadInput } from "@/server/api-v1/writes";

export const dynamic = "force-dynamic";

/** POST /api/v1/leads: add a new sales lead. */
export const POST = writeEndpoint(leadInput, (actor, body) => apiCreateLead(actor, body));
