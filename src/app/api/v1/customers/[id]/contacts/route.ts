import { writeEndpoint } from "@/server/api-v1/core";
import { apiAddContact, contactInput } from "@/server/api-v1/writes";

export const dynamic = "force-dynamic";

/** POST /api/v1/customers/{id}/contacts: add a contact person. */
export const POST = writeEndpoint(contactInput, (actor, body, p) => apiAddContact(actor, body, p.id!));
