import { z } from "zod";
import type { ChatTurn } from "./run";

/**
 * Validates the conversation a chat widget sends back with each question. The visitor's own
 * questions are length-limited; Pumpy's earlier replies can be long (detailed compliance answers),
 * so they are accepted and shortened rather than refused, which used to break long chats.
 */
export function chatHistorySchema({ maxQuestion, maxReply, keep }: { maxQuestion: number; maxReply: number; keep: number }) {
  const turn = z.discriminatedUnion("role", [
    z.object({ role: z.literal("user"), text: z.string().trim().min(1).max(maxQuestion * 2).transform((t) => t.slice(0, maxQuestion)) }),
    z.object({ role: z.literal("assistant"), text: z.string().trim().min(1).max(40_000).transform((t) => (t.length > maxReply ? `${t.slice(0, maxReply)}…` : t)) }),
  ]);
  return z
    .array(turn)
    .min(1)
    .max(200)
    .transform((all) => trimHistory(all, keep))
    .refine((m) => m.length > 0 && m.at(-1)?.role === "user", "The conversation must end with a question.");
}

/** The last `keep` turns, starting with a question (the model needs user first). */
export function trimHistory(turns: ChatTurn[], keep: number): ChatTurn[] {
  let out = turns.slice(-keep);
  while (out.length && out[0]!.role !== "user") out = out.slice(1);
  return out;
}
