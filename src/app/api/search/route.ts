import { NextResponse, type NextRequest } from "next/server";
import { getActor } from "@/server/auth/session";
import { globalSearch } from "@/server/services/search";

export const dynamic = "force-dynamic";

/** Results for the search bar's as-you-type dropdown (staff only). */
export async function GET(req: NextRequest) {
  const actor = await getActor();
  if (!actor || actor.kind !== "STAFF") return NextResponse.json({ error: "Unauthenticated" }, { status: 401 });
  if (actor.mfaEnrollmentRequired || (actor.mfaEnabled && !actor.mfaVerified)) return NextResponse.json({ error: "MFA required" }, { status: 403 });
  const groups = await globalSearch(actor, req.nextUrl.searchParams.get("q") ?? "", 5);
  return NextResponse.json({ groups }, { headers: { "Cache-Control": "no-store" } });
}
