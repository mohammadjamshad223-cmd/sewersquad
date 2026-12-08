import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { getActor } from "@/server/auth/session";
import { hasPermission } from "@/server/authz/check";
import { integrations } from "@/server/env";
import { randomToken } from "@/server/crypto";
import { trackiAuthorizeUrl } from "@/server/integrations/tracki";

export const dynamic = "force-dynamic";

/** Settings → "Connect Tracki": send the owner to Tracki to sign in and allow access. */
export async function GET(req: Request) {
  const actor = await getActor();
  if (!actor || actor.kind !== "STAFF" || !hasPermission(actor, "settings.write")) return NextResponse.redirect(new URL("/login", req.url));
  if (!integrations.tracki()) return NextResponse.redirect(new URL("/admin/settings?tab=integrations&tracki=missing", req.url));
  const state = randomToken(24);
  (await cookies()).set("ss_tracki_state", state, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", maxAge: 600, path: "/api/tracki" });
  return NextResponse.redirect(trackiAuthorizeUrl(state));
}
