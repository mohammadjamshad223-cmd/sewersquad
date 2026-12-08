import { NextResponse } from "next/server";
import { z } from "zod";
import { getActor } from "@/server/auth/session";
import { customerScopeFor } from "@/server/authz/scope";
import { customerTruckForJob } from "@/server/services/truck-tracking";

export const dynamic = "force-dynamic";

/** The truck's position for a customer's visit today (nothing on other days). */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const actor = await getActor();
  if (!actor || actor.kind !== "CUSTOMER") return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  if (actor.mfaEnrollmentRequired || (actor.mfaEnabled && !actor.mfaVerified)) return NextResponse.json({ error: "MFA required" }, { status: 403 });
  const id = z.string().uuid().safeParse((await params).id);
  if (!id.success) return NextResponse.json({ active: false });
  const scope = await customerScopeFor(actor);
  const t = await customerTruckForJob(scope.locationIds, id.data);
  return NextResponse.json(t.active ? { active: true, trucks: t.truck ? [t.truck] : [] } : { active: false }, { headers: { "Cache-Control": "no-store" } });
}
