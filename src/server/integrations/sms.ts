import "server-only";
import { env, integrations } from "../env";
import type { SendResult } from "./email";
import { toE164 } from "@/lib/phone";

/** Optional SMS via Quo (preferred when set) or Twilio. Returns "skipped" when neither is configured. */
export async function sendSms(to: string, body: string): Promise<SendResult> {
  if (!integrations.sms()) return { status: "skipped", reason: "Texting not configured (QUO_* or TWILIO_*)." };
  const number = toE164(to);
  if (!number) return { status: "failed", error: `Not a valid mobile number: "${to.slice(0, 40)}". Use a 10-digit US number or +country format.` };
  return integrations.quo() ? sendQuo(number, body) : sendTwilio(number, body);
}

// ---- Quo (formerly OpenPhone): https://www.quo.com/docs ------------------------------------------

const QUO_API = "https://api.quo.com";
const QUO_VERSION = "2026-03-30";
const quoHeaders = () => ({ Authorization: env().QUO_API_KEY!, "Quo-Api-Version": QUO_VERSION, "Content-Type": "application/json" });

/** Quo sends from a phone number ID (PN…); look it up from the number once. */
let quoNumberId: { number: string; id: string } | null = null;
async function quoFromId(): Promise<{ id: string } | { error: string; status: number }> {
  const raw = env().QUO_FROM_NUMBER!.trim();
  if (/^PN\w+$/.test(raw)) return { id: raw };
  const number = toE164(raw);
  if (!number) return { error: `QUO_FROM_NUMBER "${raw.slice(0, 20)}" isn't a phone number. Use your Quo number, e.g. +17135550100.`, status: 0 };
  if (quoNumberId?.number === number) return { id: quoNumberId.id };
  const res = await fetch(`${QUO_API}/phone-numbers?phoneNumber=${encodeURIComponent(number)}&limit=1`, { headers: quoHeaders(), signal: AbortSignal.timeout(10_000) });
  if (!res.ok) return { error: await quoError(res), status: res.status };
  const { data = [] } = (await res.json()) as { data?: { id: string; phoneNumber: string }[] };
  const found = data.find((d) => d.phoneNumber === number) ?? data[0];
  if (!found) return { error: `${number} isn't a number in this Quo workspace. Check QUO_FROM_NUMBER, or that the API key is from the workspace that owns the number.`, status: 404 };
  quoNumberId = { number, id: found.id };
  return { id: found.id };
}

async function quoError(res: Response) {
  const text = await res.text();
  try {
    const j = JSON.parse(text) as { title?: string; message?: string; error?: { message?: string } };
    return `Quo ${res.status}: ${[j.title, j.message ?? j.error?.message].filter(Boolean).join(" — ") || text.slice(0, 200)}`;
  } catch {
    return `Quo ${res.status}: ${text.slice(0, 200)}`;
  }
}

async function sendQuo(number: string, body: string): Promise<SendResult> {
  try {
    const from = await quoFromId();
    if ("error" in from) return { status: "failed", error: from.error, permanent: from.status === 401 || from.status === 404 };
    const res = await fetch(`${QUO_API}/messages`, { method: "POST", headers: quoHeaders(), body: JSON.stringify({ content: body.slice(0, 600), from: from.id, to: [number] }), signal: AbortSignal.timeout(10_000) });
    if (!res.ok) {
      const error = await quoError(res);
      const optedOut = /opted out/i.test(error);
      return { status: "failed", error, unsubscribed: optedOut, permanent: optedOut || /invalid .?to|unreachable/i.test(error) };
    }
    const { data } = (await res.json()) as { data?: { id?: string } };
    return { status: "sent", providerId: data?.id ?? null };
  } catch (err) {
    return { status: "failed", error: err instanceof Error ? err.message : String(err) };
  }
}

/** Plain-language fixes for what Quo reports while getting set up. */
function quoFix(error: string): string | null {
  if (/\b401\b|unauthori/i.test(error)) return "Quo didn't accept the API key. In Quo → Settings → API, generate a key and paste it into Vercel as QUO_API_KEY, then Redeploy.";
  if (/A2P|carrier registration|10DLC/i.test(error)) return "Quo won't send texts until your US carrier registration is approved. In Quo → Settings → Trust center, finish Carrier registration for this number. Texts work once it says Approved.";
  if (/TFN|toll.?free/i.test(error)) return "Your toll-free number isn't verified yet. Finish toll-free verification in Quo → Settings → Trust center.";
  if (/credit/i.test(error)) return "Your Quo account is out of messaging credits. Add credits in Quo → Settings → Billing.";
  if (/subscription/i.test(error)) return "Your Quo subscription has expired. Renew it in Quo → Settings → Billing.";
  if (/allowance/i.test(error)) return "Your plan's texting allowance is used up for now. Check Quo → Settings → Billing.";
  if (/opted out/i.test(error)) return "This phone opted out of texts from your Quo number. They can reply START to allow texts again.";
  if (/not phone number user|forbidden|\b403\b/i.test(error)) return "The API key's owner can't send from this Quo number. In Quo, add that user to the number, or create the key as a workspace owner/admin.";
  if (/limit|cap/i.test(error)) return "Quo's daily texting limit was reached. Try again tomorrow; registration approval raises the limit.";
  return null;
}

async function diagnoseQuo(to: string, body: string, steps: SmsCheckStep[]) {
  const from = await quoFromId().catch((e: unknown) => ({ error: e instanceof Error ? e.message : String(e), status: 0 }));
  if ("error" in from) {
    steps.push({ label: "Quo key and number", ok: false, detail: quoFix(from.error) ?? from.error });
    return;
  }
  steps.push({ label: "Quo key and number", ok: true, detail: "Quo accepted the key and found your number." });
  const sent = await sendQuo(toE164(to) ?? to, body);
  if (sent.status !== "sent") {
    const error = sent.status === "failed" ? sent.error : sent.reason;
    steps.push({ label: "Quo accepts the text", ok: false, detail: quoFix(error) ?? error });
    return;
  }
  steps.push({ label: "Quo accepts the text", ok: true });
  let last: { status?: string } = {};
  for (let i = 0; i < 6; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    try {
      const res = await fetch(`${QUO_API}/messages/${sent.providerId}`, { headers: quoHeaders(), signal: AbortSignal.timeout(10_000) });
      if (res.ok) last = ((await res.json()) as { data?: { status?: string } }).data ?? {};
    } catch {
      // Keep polling.
    }
    if (last.status === "delivered" || last.status === "undelivered" || last.status === "failed") break;
  }
  if (last.status === "delivered") steps.push({ label: "Delivered to the phone", ok: true, detail: "The carrier confirmed delivery. Texting works." });
  else if (last.status === "undelivered" || last.status === "failed") steps.push({ label: "Delivered to the phone", ok: false, detail: "The carrier didn't deliver it. Most often this means Quo's carrier registration (Settings → Trust center) isn't approved yet. The message shows as failed in your Quo inbox with the reason." });
  else steps.push({ label: "Delivered to the phone", ok: null, detail: "Sent, but the carrier hasn't confirmed yet. Check the phone and your Quo inbox; if nothing arrives in a minute, try again." });
}

// ---- Twilio -------------------------------------------------------------------------------------

async function sendTwilio(number: string, body: string): Promise<SendResult> {
  const e = env();
  try {
    const res = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${e.TWILIO_ACCOUNT_SID}/Messages.json`, {
      method: "POST",
      headers: {
        Authorization: `Basic ${Buffer.from(`${e.TWILIO_ACCOUNT_SID}:${e.TWILIO_AUTH_TOKEN}`).toString("base64")}`,
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        To: number,
        ...(e.TWILIO_MESSAGING_SERVICE_SID ? { MessagingServiceSid: e.TWILIO_MESSAGING_SERVICE_SID } : { From: toE164(e.TWILIO_FROM_NUMBER) ?? e.TWILIO_FROM_NUMBER! }),
        Body: body.slice(0, 600),
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) {
      const text = await res.text();
      // 21610: the recipient replied STOP. Retrying never succeeds, so report it distinctly.
      const code = Number((/"code"\s*:\s*(\d+)/.exec(text) ?? [])[1]);
      return { status: "failed", error: `Twilio ${res.status}${code ? ` (code ${code})` : ""}: ${text.slice(0, 300)}`, unsubscribed: code === 21610, permanent: code === 21610 || code === 21211 || code === 21614 };
    }
    const json = (await res.json()) as { sid?: string };
    return { status: "sent", providerId: json.sid ?? null };
  } catch (err) {
    return { status: "failed", error: err instanceof Error ? err.message : String(err) };
  }
}

/** Plain-language fixes for the Twilio error codes a new setup runs into. */
const TWILIO_FIXES: Record<number, string> = {
  20003: "Twilio rejected the Account SID / Auth Token. Copy both again from the Twilio Console home page into Vercel (TWILIO_ACCOUNT_SID, TWILIO_AUTH_TOKEN), then Redeploy.",
  20404: "Twilio couldn't find that Account SID or Messaging Service. Check TWILIO_MESSAGING_SERVICE_SID (starts with MG) in Vercel, then Redeploy.",
  21211: "That isn't a valid phone number. Use a 10-digit US mobile number.",
  21408: "Texting to this country isn't turned on in Twilio (Messaging → Settings → Geo permissions).",
  21606: "The 'from' number can't send texts. Use the Twilio number you bought, or set TWILIO_MESSAGING_SERVICE_SID instead.",
  21608: "Your Twilio account is still a trial, which can only text numbers you verified. Upgrade the account in Twilio (Admin → Billing).",
  21610: "This phone replied STOP. Reply START from it to allow texts again.",
  21612: "Twilio can't send from your number to this phone. Check that the number in Twilio has SMS turned on.",
  21614: "That number is a landline or can't receive texts.",
  21659: "The 'from' number isn't one of your Twilio numbers. Fix TWILIO_FROM_NUMBER, or use TWILIO_MESSAGING_SERVICE_SID.",
  21703: "The Messaging Service has no phone number in it. In Twilio → Messaging → Services → your service → Sender Pool, add your number.",
  21704: "The Messaging Service has no phone number in it. In Twilio → Messaging → Services → your service → Sender Pool, add your number.",
  30003: "The phone was off or out of service. Try another phone.",
  30005: "The carrier says this number doesn't exist.",
  30006: "That number is a landline or can't receive texts.",
  30007: "The carrier filtered the text as spam. Usually goes away once your A2P campaign is approved.",
  30032: "Your toll-free number isn't verified yet. Finish toll-free verification in Twilio, or use a local 10DLC number.",
  30034: "Blocked by the carrier because your number isn't registered yet (A2P 10DLC). Texts start working once Twilio approves your Brand and Campaign and the number is in that campaign's Messaging Service.",
  30044: "Your Twilio trial has ended. Upgrade the account in Twilio (Admin → Billing).",
};
const fix = (code: number | null | undefined) => (code && TWILIO_FIXES[code]) || null;

export type SmsCheckStep = { label: string; ok: boolean | null; detail?: string };

/**
 * Settings → "Send test text": sends a real text and follows it to the phone, checking the
 * Twilio settings, A2P registration and the carrier's delivery result on the way.
 */
export async function diagnoseSms(to: string, body: string): Promise<SmsCheckStep[]> {
  const steps: SmsCheckStep[] = [];
  const e = env();
  if (!integrations.sms()) {
    steps.push({ label: "Texting settings in this deploy", ok: false, detail: "Missing. In Vercel → Settings → Environment Variables (Production) add QUO_API_KEY (from Quo → Settings → API) and QUO_FROM_NUMBER (your Quo number, e.g. +17135550100), then Redeploy." });
    return steps;
  }
  if (integrations.quo()) {
    steps.push({ label: "Texting settings in this deploy", ok: true, detail: `Sending through Quo from ${e.QUO_FROM_NUMBER}.` });
    await diagnoseQuo(to, body, steps);
    return steps;
  }
  steps.push({ label: "Twilio settings in this deploy", ok: true, detail: e.TWILIO_MESSAGING_SERVICE_SID ? `Sending through Messaging Service …${e.TWILIO_MESSAGING_SERVICE_SID.slice(-4)}.` : `Sending from ${e.TWILIO_FROM_NUMBER}. A Messaging Service (TWILIO_MESSAGING_SERVICE_SID) is recommended for A2P.` });
  const auth = `Basic ${Buffer.from(`${e.TWILIO_ACCOUNT_SID}:${e.TWILIO_AUTH_TOKEN}`).toString("base64")}`;
  const get = (url: string) => fetch(url, { headers: { Authorization: auth }, signal: AbortSignal.timeout(10_000) });

  if (e.TWILIO_MESSAGING_SERVICE_SID) {
    try {
      const res = await get(`https://messaging.twilio.com/v1/Services/${e.TWILIO_MESSAGING_SERVICE_SID}/Compliance/Usa2p`);
      if (res.status === 401) {
        steps.push({ label: "Twilio sign-in", ok: false, detail: TWILIO_FIXES[20003] });
        return steps;
      }
      if (res.status === 404) steps.push({ label: "A2P registration (carrier approval)", ok: false, detail: TWILIO_FIXES[20404] });
      else if (res.ok) {
        const { compliance = [] } = (await res.json()) as { compliance?: { campaign_status?: string }[] };
        const status = compliance[0]?.campaign_status?.toUpperCase();
        steps.push(
          !status
            ? { label: "A2P registration (carrier approval)", ok: false, detail: "No A2P campaign is attached to this Messaging Service yet. In Twilio → Messaging → Regulatory Compliance, finish the Brand and Campaign and pick this Messaging Service for the campaign." }
            : status === "VERIFIED"
              ? { label: "A2P registration (carrier approval)", ok: true, detail: "Campaign approved." }
              : status === "FAILED"
                ? { label: "A2P registration (carrier approval)", ok: false, detail: "The campaign was rejected. Open it in Twilio → Messaging → Regulatory Compliance to see why, fix it and resubmit." }
                : { label: "A2P registration (carrier approval)", ok: false, detail: `Campaign is ${status.toLowerCase().replace(/_/g, " ")}: still waiting on carrier approval (usually a few days, up to 2 weeks). Texts to most phones are blocked until then.` },
        );
      }
    } catch {
      // The registration lookup is a hint; the real send below is the actual test.
    }
  }

  const sent = await sendSms(to, body);
  if (sent.status !== "sent") {
    const code = Number((/code (\d+)/.exec(sent.status === "failed" ? sent.error : "") ?? [])[1]);
    steps.push({ label: "Twilio accepts the text", ok: false, detail: fix(code) ?? (sent.status === "failed" ? sent.error : sent.reason) });
    return steps;
  }
  steps.push({ label: "Twilio accepts the text", ok: true });

  // Follow the message until the carrier reports back (usually a few seconds).
  let last: { status?: string; error_code?: number | null } = {};
  for (let i = 0; i < 6; i++) {
    await new Promise((r) => setTimeout(r, 2000));
    try {
      const res = await get(`https://api.twilio.com/2010-04-01/Accounts/${e.TWILIO_ACCOUNT_SID}/Messages/${sent.providerId}.json`);
      if (res.ok) last = (await res.json()) as typeof last;
    } catch {
      // Keep polling.
    }
    if (last.status === "delivered" || last.status === "undelivered" || last.status === "failed") break;
  }
  if (last.status === "delivered") steps.push({ label: "Delivered to the phone", ok: true, detail: "The carrier confirmed delivery. Texting works." });
  else if (last.status === "undelivered" || last.status === "failed") steps.push({ label: "Delivered to the phone", ok: false, detail: fix(last.error_code) ?? `The carrier didn't deliver it${last.error_code ? ` (Twilio error ${last.error_code})` : ""}.` });
  else steps.push({ label: "Delivered to the phone", ok: null, detail: "Sent, but the carrier hasn't confirmed yet. Check the phone; if nothing arrives in a minute, try the test again." });
  return steps;
}
