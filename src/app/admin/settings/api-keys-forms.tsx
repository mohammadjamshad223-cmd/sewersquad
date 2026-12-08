"use client";

import * as React from "react";
import { Copy, KeyRound } from "lucide-react";
import { ActionButton, ActionForm, Field, SubmitButton, type ActionState } from "@/components/ui/form";
import { Input, Select } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { createApiKeyAction, revokeApiKeyAction } from "@/app/admin/_actions/settings";

/** Make a key; it is shown here once and can't be seen again. */
export function CreateApiKeyForm() {
  const [key, setKey] = React.useState<string | null>(null);
  const [copied, setCopied] = React.useState(false);
  return (
    <div className="space-y-3">
      <ActionForm
        action={createApiKeyAction as (s: ActionState, fd: FormData) => Promise<ActionState>}
        successMessage={false}
        resetOnSuccess
        onSuccess={(s) => { if (s.ok) { setKey((s.data as { key: string }).key); setCopied(false); } }}
        className="grid gap-3 sm:grid-cols-[1fr_auto_auto] sm:items-end"
      >
        <Field label="Key name" name="name" required hint="Which agent or tool will use it.">
          <Input placeholder="e.g. Sales agent" />
        </Field>
        <Field label="Access" name="access">
          <Select defaultValue="WRITE">
            <option value="WRITE">Read &amp; write</option>
            <option value="READ">Read only</option>
          </Select>
        </Field>
        <SubmitButton pendingText="Creating…"><KeyRound /> Create key</SubmitButton>
      </ActionForm>
      {key && (
        <div className="space-y-2 rounded-md border border-warning/40 bg-warning/5 p-3">
          <p className="font-medium">Copy this key now. It won&apos;t be shown again.</p>
          <div className="flex flex-wrap items-center gap-2">
            <code className="break-all rounded bg-muted px-2 py-1 text-[13px]">{key}</code>
            <Button type="button" size="sm" variant="secondary" onClick={() => { void navigator.clipboard?.writeText(key).then(() => setCopied(true)); }}>
              <Copy /> {copied ? "Copied" : "Copy"}
            </Button>
          </div>
          <p className="text-[13px] text-muted-foreground">Paste it only into your agent&apos;s settings (where it asks for an API key or Bearer token). Anyone with this key can do what it allows.</p>
        </div>
      )}
    </div>
  );
}

export function RevokeApiKeyButton({ id, name }: { id: string; name: string }) {
  return (
    <ActionButton size="sm" variant="ghost" action={() => revokeApiKeyAction(id) as Promise<ActionState>} confirm={`Revoke "${name}"? Anything using it stops working right away.`} successMessage="Key revoked.">
      Revoke
    </ActionButton>
  );
}
