import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { assertSignedIn } from "@/server/authz/guards";
import { rateLimit } from "@/server/auth/rate-limit";
import { route } from "@/server/route";
import { badRequest } from "@/server/errors";
import { askPumpy } from "@/server/assistant/run";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const body = z.object({
  messages: z
    .array(z.object({ role: z.enum(["user", "assistant"]), text: z.string().trim().min(1).max(4000) }))
    .min(1)
    .max(30)
    .refine((m) => m[0]?.role === "user" && m.at(-1)?.role === "user", "The conversation must start and end with a question."),
});

/** Pumpy chat: one reply per request, for any signed-in person (staff, driver or customer). */
export const POST = route(async (req: NextRequest) => {
  const actor = await assertSignedIn();
  // Customers get a tighter limit than staff; both reset hourly.
  await rateLimit(`assistant:${actor.userId}`, actor.kind === "CUSTOMER" ? 40 : 150, 3600);
  const parsed = body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) throw badRequest("Invalid message.");
  const reply = await askPumpy(actor, parsed.data.messages);
  return NextResponse.json({ reply }, { headers: { "Cache-Control": "no-store" } });
});
