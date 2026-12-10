import { describe, expect, it } from "vitest";
import { chatHistorySchema } from "@/server/assistant/history";

const schema = chatHistorySchema({ maxQuestion: 2000, maxReply: 6000, keep: 19 });
const convo = (pairs: number, replyLen = 300) => [
  ...Array.from({ length: pairs }, (_, i) => [
    { role: "user" as const, text: `Question ${i + 1}?` },
    { role: "assistant" as const, text: `Answer ${i + 1} `.padEnd(replyLen, "x") },
  ]).flat(),
  { role: "user" as const, text: "One more question?" },
];

describe("Pumpy chat history", () => {
  it("accepts long chats with long replies (used to fail from the 8th question)", () => {
    const r = schema.safeParse(convo(12, 9000));
    expect(r.success).toBe(true);
    const m = r.data!;
    expect(m).toHaveLength(19);
    expect(m[0]!.role).toBe("user");
    expect(m.at(-1)!.text).toBe("One more question?");
    expect(Math.max(...m.map((t) => t.text.length))).toBeLessThanOrEqual(6001);
  });

  it("starts with a question even when trimming lands on a reply", () => {
    const r = schema.safeParse(convo(10).slice(1));
    expect(r.success).toBe(true);
    expect(r.data![0]!.role).toBe("user");
  });

  it("still refuses a conversation that doesn't end with a question, or a huge question", () => {
    expect(schema.safeParse(convo(2).slice(0, -1)).success).toBe(false);
    expect(schema.safeParse([{ role: "user", text: "x".repeat(5000) }]).success).toBe(false);
    expect(schema.safeParse([]).success).toBe(false);
  });
});
