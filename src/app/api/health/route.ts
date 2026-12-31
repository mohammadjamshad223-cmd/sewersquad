import { NextResponse, type NextRequest } from "next/server";
import { Prisma } from "@prisma/client";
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
  } catch (err) {
    // Only the error's category goes out (never the message, which can hold connection details),
    // so an outage can be diagnosed from outside: e.g. P1000 = login refused, P1001 = can't reach.
    const code = err instanceof Prisma.PrismaClientInitializationError ? (err.errorCode ?? "init") : err instanceof Prisma.PrismaClientKnownRequestError ? err.code : "unknown";
    const quota = err instanceof Error && /quota|exceeded|suspend|disabled/i.test(err.message) ? "limit" : undefined;
    return NextResponse.json({ ok: false, db: "down", code, ...(quota ? { hint: quota } : {}) }, { status: 503 });
  }
}
