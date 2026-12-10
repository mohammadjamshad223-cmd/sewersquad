import { writeEndpoint } from "@/server/api-v1/core";
import { sitePageJson, sitePageUpdate, updateSitePage } from "@/server/services/site-pages";

export const dynamic = "force-dynamic";

/** PATCH /api/v1/site-pages/<id> (read & write key): change a page; send published:false to take it down. */
export const PATCH = writeEndpoint(sitePageUpdate, async (actor, body, params) => ({ data: sitePageJson(await updateSitePage(actor, { id: params.id! }, body)) }));
