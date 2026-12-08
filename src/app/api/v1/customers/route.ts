import { listEndpoint, methodNotAllowed, writeEndpoint } from "@/server/api-v1/core";
import { listCustomers } from "@/server/api-v1/resources";
import { apiCreateCustomer, customerCreateInput } from "@/server/api-v1/writes";

export const dynamic = "force-dynamic";

/** GET /api/v1/customers (any key) · POST adds a customer (read & write key); see docs/agent-api.md. */
export const GET = listEndpoint(listCustomers);
export const POST = writeEndpoint(customerCreateInput, (actor, body) => apiCreateCustomer(actor, body));
export const PUT = methodNotAllowed;
export const PATCH = methodNotAllowed;
export const DELETE = methodNotAllowed;
