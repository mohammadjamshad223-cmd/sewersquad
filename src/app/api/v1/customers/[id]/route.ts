import { writeEndpoint } from "@/server/api-v1/core";
import { apiUpdateCustomer, customerUpdateInput } from "@/server/api-v1/writes";

export const dynamic = "force-dynamic";

/** PATCH /api/v1/customers/{id}: change a customer's name, type, email, phone, website or notes. */
export const PATCH = writeEndpoint(customerUpdateInput, (actor, body, p) => apiUpdateCustomer(actor, body, p.id!));
