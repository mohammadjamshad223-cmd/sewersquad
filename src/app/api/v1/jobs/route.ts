import { listEndpoint, methodNotAllowed, writeEndpoint } from "@/server/api-v1/core";
import { listJobs } from "@/server/api-v1/resources";
import { apiCreateJob, jobCreateInput } from "@/server/api-v1/writes";

export const dynamic = "force-dynamic";

/** GET /api/v1/jobs (any key) · POST schedules service (read & write key); see docs/agent-api.md. */
export const GET = listEndpoint(listJobs);
export const POST = writeEndpoint(jobCreateInput, (actor, body) => apiCreateJob(actor, body));
export const PUT = methodNotAllowed;
export const PATCH = methodNotAllowed;
export const DELETE = methodNotAllowed;
