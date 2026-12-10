import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { route } from "@/server/route";
import { rateLimit } from "@/server/auth/rate-limit";
import { badRequest } from "@/server/errors";
import { askPumpyVisitor } from "@/server/assistant/run";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const body = z.object({
  messages: z
    .array(z.object({ role: z.enum(["user", "assistant"]), text: z.string().trim().min(1).max(2000) }))
    .min(1)
    .max(20)
    .refine((m) => m[0]?.role === "user" && m.at(-1)?.role === "user", "The conversation must start and end with a question."),
});

/** Pumpy on the public website: anyone can ask, so it is limited per visitor and per day overall. */
export const POST = route(async (req: NextRequest) => {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "unknown";
  await rateLimit(`site-chat:${ip}`, 25, 3600);
  await rateLimit("site-chat:all", 1500, 86_400);
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) throw badRequest("Invalid message.");
  const reply = await askPumpyVisitor(parsed.data.messages);
  return NextResponse.json({ reply }, { headers: { "Cache-Control": "no-store" } });
});
