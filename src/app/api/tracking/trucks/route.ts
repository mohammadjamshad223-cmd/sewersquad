import { NextResponse } from "next/server";
import { getActor } from "@/server/auth/session";
import { hasPermission } from "@/server/authz/check";
import { truckPositions } from "@/server/integrations/tracki";

export const dynamic = "force-dynamic";

/** Live truck positions for staff maps. */
export async function GET() {
  const actor = await getActor();
  if (!actor || actor.kind !== "STAFF" || !hasPermission(actor, "jobs.read")) return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  if (actor.mfaEnrollmentRequired || (actor.mfaEnabled && !actor.mfaVerified)) return NextResponse.json({ error: "MFA required" }, { status: 403 });
  return NextResponse.json({ trucks: await truckPositions() }, { headers: { "Cache-Control": "no-store" } });
}
