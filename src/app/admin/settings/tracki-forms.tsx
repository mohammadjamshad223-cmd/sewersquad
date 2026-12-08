"use client";

import { ActionForm, Field, SubmitButton, type ActionState } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { disconnectTrackiAction, linkTrackiDeviceAction, signInTrackiAction } from "@/app/admin/_actions/settings";

export function TrackiDisconnect() {
  return (
    <ActionForm action={disconnectTrackiAction as (s: ActionState, fd: FormData) => Promise<ActionState>} className="inline">
      <SubmitButton size="sm" variant="ghost">Disconnect</SubmitButton>
    </ActionForm>
  );
}

export function TrackiLinkForm({ vehicleId, deviceId }: { vehicleId: string; deviceId: string }) {
  return (
    <ActionForm action={linkTrackiDeviceAction as (s: ActionState, fd: FormData) => Promise<ActionState>} className="flex items-center gap-2">
      <input type="hidden" name="vehicleId" value={vehicleId} />
      <Input name="deviceId" defaultValue={deviceId} placeholder="Tracker ID" aria-label="Tracki device ID" inputMode="numeric" className="h-8 w-36" />
      <SubmitButton size="sm" variant="secondary">Save</SubmitButton>
    </ActionForm>
  );
}

/** Tracki issues access only to a signed-in session, so the owner signs in here once. */
export function TrackiSignInForm({ reconnect = false }: { reconnect?: boolean }) {
  return (
    <ActionForm action={signInTrackiAction as (s: ActionState, fd: FormData) => Promise<ActionState>} className="grid gap-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end" resetOnSuccess>
      <Field label="Tracki email" name="username" required>
        <Input type="email" autoComplete="off" />
      </Field>
      <Field label="Tracki password" name="password" required>
        <Input type="password" autoComplete="off" />
      </Field>
      <SubmitButton pendingText="Connecting…">{reconnect ? "Reconnect Tracki" : "Connect Tracki"}</SubmitButton>
    </ActionForm>
  );
}
