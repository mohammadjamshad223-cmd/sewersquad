import { writeEndpoint } from "@/server/api-v1/core";
import { apiAddLocation, locationInput } from "@/server/api-v1/writes";

export const dynamic = "force-dynamic";

/** POST /api/v1/customers/{id}/locations: add a service address (and its traps). */
export const POST = writeEndpoint(locationInput, (actor, body, p) => apiAddLocation(actor, body, p.id!));
