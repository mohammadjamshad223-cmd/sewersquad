"use client";

import { ActionForm, SubmitButton, type ActionState } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { disconnectTrackiAction, linkTrackiDeviceAction } from "@/app/admin/_actions/settings";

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
