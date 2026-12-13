import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/server/db";

export const dynamic = "force-dynamic";

/**
 * `GET /api/health` says the app is up without touching the database, so a frequent uptime monitor
 * doesn't keep the Neon database awake around the clock (it suspends after 5 idle minutes).
 * `GET /api/health?db=1` also checks the database; poll that one rarely (e.g. hourly).
 */
export async function GET(req: NextRequest) {
  if (req.nextUrl.searchParams.get("db") !== "1") return NextResponse.json({ ok: true });
  try {
    await prisma.$queryRaw`SELECT 1`;
    return NextResponse.json({ ok: true, db: "up" });
  } catch {
    return NextResponse.json({ ok: false, db: "down" }, { status: 503 });
  }
}
