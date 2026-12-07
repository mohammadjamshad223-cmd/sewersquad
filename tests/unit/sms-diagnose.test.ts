import { afterEach, describe, expect, it, vi } from "vitest";

const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

async function load() {
  vi.resetModules();
  vi.stubEnv("TWILIO_ACCOUNT_SID", "AC123");
  vi.stubEnv("TWILIO_AUTH_TOKEN", "tok");
  vi.stubEnv("TWILIO_MESSAGING_SERVICE_SID", "MG456");
  vi.useFakeTimers({ toFake: ["setTimeout"] });
  return import("@/server/integrations/sms");
}

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

async function run(responses: Response[]) {
  const { diagnoseSms } = await load();
  const fetchMock = vi.fn(async () => responses.shift()!);
  vi.stubGlobal("fetch", fetchMock);
  const p = diagnoseSms("713-555-0101", "hi");
  await vi.runAllTimersAsync();
  return p;
}

describe("diagnoseSms", () => {
  it("explains a carrier block on an unregistered number (30034)", async () => {
    const steps = await run([json({ compliance: [{ campaign_status: "IN_PROGRESS" }] }), json({ sid: "SM1" }, 201), json({ status: "undelivered", error_code: 30034 })]);
    expect(steps.map((s) => s.ok)).toEqual([true, false, true, false]);
    expect(steps[1]?.detail).toMatch(/in progress/);
    expect(steps[3]?.detail).toMatch(/A2P 10DLC/);
  });

  it("reports delivery when the campaign is approved", async () => {
    const steps = await run([json({ compliance: [{ campaign_status: "VERIFIED" }] }), json({ sid: "SM1" }, 201), json({ status: "delivered" })]);
    expect(steps.every((s) => s.ok)).toBe(true);
  });

  it("stops at bad credentials", async () => {
    const steps = await run([json({ code: 20003 }, 401)]);
    expect(steps.at(-1)).toMatchObject({ ok: false, detail: expect.stringMatching(/Auth Token/) });
  });

  it("translates a send-time error code", async () => {
    const steps = await run([json({ compliance: [] }), json({ code: 21608, message: "unverified" }, 400)]);
    expect(steps.at(-1)).toMatchObject({ label: "Twilio accepts the text", ok: false, detail: expect.stringMatching(/trial/) });
  });
});

async function runQuo(responses: Response[]) {
  vi.resetModules();
  vi.stubEnv("QUO_API_KEY", "quo-key");
  vi.stubEnv("QUO_FROM_NUMBER", "(713) 555-0100");
  vi.useFakeTimers({ toFake: ["setTimeout"] });
  const { diagnoseSms, sendSms } = await import("@/server/integrations/sms");
  const calls: { url: string; init?: RequestInit }[] = [];
  vi.stubGlobal("fetch", vi.fn(async (url: string, init?: RequestInit) => { calls.push({ url, init }); return responses.shift()!; }));
  return { diagnoseSms, sendSms, calls };
}

describe("Quo", () => {
  it("looks up the number's ID, sends with the raw API key and follows delivery", async () => {
    const { diagnoseSms, calls } = await runQuo([json({ data: [{ id: "PNabc", phoneNumber: "+17135550100" }] }), json({ data: { id: "AC1" } }, 202), json({ data: { status: "delivered" } })]);
    const p = diagnoseSms("713-555-0101", "hi");
    await vi.runAllTimersAsync();
    const steps = await p;
    expect(steps.every((s) => s.ok)).toBe(true);
    expect(calls[0]!.url).toBe("https://api.quo.com/phone-numbers?phoneNumber=%2B17135550100&limit=1");
    expect(calls[1]!.init?.headers).toMatchObject({ Authorization: "quo-key", "Quo-Api-Version": "2026-03-30" });
    expect(JSON.parse(String(calls[1]!.init?.body))).toEqual({ content: "hi", from: "PNabc", to: ["+17135550101"] });
  });

  it("explains an unapproved carrier registration", async () => {
    const { diagnoseSms } = await runQuo([json({ data: [{ id: "PNabc", phoneNumber: "+17135550100" }] }), json({ title: "A2P Registration Not Approved", message: "Complete US carrier registration" }, 400)]);
    const steps = await diagnoseSms("713-555-0101", "hi");
    expect(steps.at(-1)).toMatchObject({ label: "Quo accepts the text", ok: false, detail: expect.stringMatching(/Trust center/) });
  });

  it("marks opted-out recipients as unsubscribed", async () => {
    const { sendSms } = await runQuo([json({ data: [{ id: "PNabc", phoneNumber: "+17135550100" }] }), json({ title: "User Opted Out", message: "Recipient opted out" }, 400)]);
    expect(await sendSms("713-555-0101", "hi")).toMatchObject({ status: "failed", unsubscribed: true, permanent: true });
  });

  it("is preferred over Twilio when both are set", async () => {
    vi.stubEnv("TWILIO_ACCOUNT_SID", "AC123");
    vi.stubEnv("TWILIO_AUTH_TOKEN", "tok");
    vi.stubEnv("TWILIO_FROM_NUMBER", "+17135550199");
    const { sendSms, calls } = await runQuo([json({ data: [{ id: "PNabc", phoneNumber: "+17135550100" }] }), json({ data: { id: "AC1" } }, 202)]);
    expect(await sendSms("713-555-0101", "hi")).toMatchObject({ status: "sent", providerId: "AC1" });
    expect(calls.every((c) => c.url.startsWith("https://api.quo.com/"))).toBe(true);
  });
});
