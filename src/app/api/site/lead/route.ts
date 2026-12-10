import { NextResponse, type NextRequest } from "next/server";
import { route } from "@/server/route";
import { rateLimit } from "@/server/auth/rate-limit";
import { createWebsiteLead, websiteLeadSchema } from "@/server/services/leads";

export const dynamic = "force-dynamic";

/** Public quote form on sewersquadservices.com. No sign-in; rate-limited per IP; honeypot field "website". */
export const POST = route(async (req: NextRequest) => {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  if (!body || typeof body !== "object") return NextResponse.json({ ok: false, error: "Invalid request." }, { status: 400 });
  // Bots fill the hidden "website" field; pretend it worked so they move on.
  if (typeof body.website === "string" && body.website.trim()) return NextResponse.json({ ok: true });
  await rateLimit(`site-lead:${ip}`, 8, 3600);
  const parsed = websiteLeadSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ ok: false, error: parsed.error.issues[0]?.message ?? "Please check the form." }, { status: 400 });
  }
  await createWebsiteLead(parsed.data, { ip, userAgent: req.headers.get("user-agent") ?? "" });
  return NextResponse.json({ ok: true }, { headers: { "Cache-Control": "no-store" } });
});
