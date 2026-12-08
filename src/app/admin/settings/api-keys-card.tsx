import { env } from "@/server/env";
import { listApiKeys } from "@/server/api-v1/keys";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { formatInstant } from "@/lib/dates";
import { CreateApiKeyForm, RevokeApiKeyButton } from "./api-keys-forms";

/** Settings → Integrations: keys that let AI agents read and update the CRM. */
export async function ApiKeysCard({ canWrite, tz }: { canWrite: boolean; tz: string }) {
  const keys = await listApiKeys();
  const base = `${env().APP_URL.replace(/\/$/, "")}/api/v1`;
  return (
    <Card className="mt-6">
      <CardHeader title="API keys for AI agents" description="Let your AI agents look up and add customers, locations, contacts, jobs, leads and daily lead lists. Invoices and payments stay read-only, and nothing can be deleted." />
      <CardBody className="space-y-4 text-[14px]">
        <ul className="space-y-1 text-[13px]">
          <li>API address: <code className="break-all">{base}</code></li>
          <li>Full description for agent tools (OpenAPI): <a className="break-all underline" href={`${base}/openapi.json`} target="_blank" rel="noreferrer">{base}/openapi.json</a></li>
          <li>Agents send the key as <code>Authorization: Bearer &lt;key&gt;</code>. Everything they change is in the audit log under the person who made the key.</li>
        </ul>
        {keys.length > 0 ? (
          <ul className="divide-y rounded-md border">
            {keys.map((k) => (
              <li key={k.id} className="flex flex-wrap items-center justify-between gap-3 px-3 py-2.5">
                <span>
                  <span className="font-medium">{k.name}</span> <Badge tone={k.access === "WRITE" ? "warning" : "neutral"}>{k.access === "WRITE" ? "Read & write" : "Read only"}</Badge>
                  <span className="block text-[12px] text-muted-foreground">
                    {k.prefix}… · made by {k.createdBy.name} {formatInstant(k.createdAt, tz)} · {k.lastUsedAt ? `last used ${formatInstant(k.lastUsedAt, tz)}` : "never used"}
                  </span>
                </span>
                {canWrite && <RevokeApiKeyButton id={k.id} name={k.name} />}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted-foreground">No keys yet.</p>
        )}
        {canWrite && <CreateApiKeyForm />}
      </CardBody>
    </Card>
  );
}
