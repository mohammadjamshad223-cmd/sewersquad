import { listEndpoint, writeEndpoint } from "@/server/api-v1/core";
import { listLeadLists } from "@/server/api-v1/resources";
import { apiCreateLeadList, leadListInput } from "@/server/api-v1/writes";

export const dynamic = "force-dynamic";

/** GET /api/v1/lead-lists (any key): lists with call results · POST adds a list (read & write key). */
export const GET = listEndpoint(listLeadLists);
export const POST = writeEndpoint(leadListInput, (actor, body) => apiCreateLeadList(actor, body));
