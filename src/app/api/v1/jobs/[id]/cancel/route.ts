import { writeEndpoint } from "@/server/api-v1/core";
import { apiCancelJob, cancelInput } from "@/server/api-v1/writes";

export const dynamic = "force-dynamic";

/** POST /api/v1/jobs/{id}/cancel: cancel a visit (a reason is required). */
export const POST = writeEndpoint(cancelInput, (actor, body, p) => apiCancelJob(actor, body, p.id!));
