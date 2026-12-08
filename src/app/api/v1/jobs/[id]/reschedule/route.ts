import { writeEndpoint } from "@/server/api-v1/core";
import { apiRescheduleJob, rescheduleInput } from "@/server/api-v1/writes";

export const dynamic = "force-dynamic";

/** POST /api/v1/jobs/{id}/reschedule: move a visit to another date (a reason is required). */
export const POST = writeEndpoint(rescheduleInput, (actor, body, p) => apiRescheduleJob(actor, body, p.id!));
