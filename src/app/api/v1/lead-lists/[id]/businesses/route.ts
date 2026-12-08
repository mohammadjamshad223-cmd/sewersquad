import { writeEndpoint } from "@/server/api-v1/core";
import { apiAddToLeadList, leadListAddInput } from "@/server/api-v1/writes";

export const dynamic = "force-dynamic";

/** POST /api/v1/lead-lists/{id}/businesses: add more businesses to a list (duplicates skipped). */
export const POST = writeEndpoint(leadListAddInput, (actor, body, p) => apiAddToLeadList(actor, body, p.id!));
