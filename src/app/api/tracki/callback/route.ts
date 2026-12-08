import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import { getActor } from "@/server/auth/session";
import { hasPermission } from "@/server/authz/check";
import { safeEqual } from "@/server/crypto";
import { audit } from "@/server/audit";
import { prisma } from "@/server/db";
import { logger } from "@/server/logger";
import { connectTracki } from "@/server/integrations/tracki";

export const dynamic = "force-dynamic";

/** Tracki sends the owner back here after they allow access. */
export async function GET(req: NextRequest) {
  const done = (result: string) => NextResponse.redirect(new URL(`/admin/settings?tab=integrations&tracki=${result}`, req.url));
  const actor = await getActor();
  if (!actor || actor.kind !== "STAFF" || !hasPermission(actor, "settings.write")) return NextResponse.redirect(new URL("/login", req.url));
  const jar = await cookies();
  const expected = jar.get("ss_tracki_state")?.value;
  jar.delete({ name: "ss_tracki_state", path: "/api/tracki" });
  const code = req.nextUrl.searchParams.get("code");
  const state = req.nextUrl.searchParams.get("state") ?? "";
  if (!code || !expected || !safeEqual(state, expected)) return done("failed");
  try {
    await connectTracki(code, actor.userId);
    await audit(prisma, { actorId: actor.userId, action: "integration.tracki_connected", entityType: "Integration", entityId: "tracki" });
    return done("connected");
  } catch (err) {
    logger.warn("tracki.connect_failed", { error: err instanceof Error ? err.message : String(err) });
    return done("failed");
  }
}
