import "server-only";
import { companyTimeZone } from "./settings";
import { logger } from "../logger";

/**
 * Today's work-day weather for Houston from the National Weather Service (api.weather.gov:
 * free, no key, US only). Cached for 30 minutes. Returns null when NWS can't be reached, so
 * the dashboard simply leaves the card out.
 */
const HOUSTON = { lat: 29.7604, lng: -95.3698 };
const NWS = "https://api.weather.gov";
const HEADERS = { "User-Agent": "(Sewer Squad portal, portal.sewersquadservices.com)", Accept: "application/geo+json" };

type Period = { startTime: string; temperature: number; probabilityOfPrecipitation?: { value: number | null }; windSpeed: string; shortForecast: string; isDaytime: boolean };
export type WeatherKind = "sun" | "cloud" | "rain" | "storm" | "snow" | "fog" | "wind";
export type Tip = { level: "danger" | "warning" | "info"; text: string };
export type Weather = {
  now: { temp: number; forecast: string; kind: WeatherKind; windMph: number };
  /** Which work day the high/low, rain and tips cover. */
  label: "Today" | "Tomorrow";
  high: number;
  low: number;
  rainChance: number;
  tips: Tip[];
  alerts: string[];
};

async function nws<T>(path: string, revalidate: number): Promise<T> {
  const res = await fetch(path.startsWith("http") ? path : `${NWS}${path}`, { headers: HEADERS, next: { revalidate }, signal: AbortSignal.timeout(6000) });
  if (!res.ok) throw new Error(`NWS ${res.status}`);
  return (await res.json()) as T;
}

const mph = (s: string) => Math.max(0, ...(s.match(/\d+/g) ?? ["0"]).map(Number));

export function kindOf(forecast: string): WeatherKind {
  const f = forecast.toLowerCase();
  if (/thunder|t-storm/.test(f)) return "storm";
  if (/snow|sleet|ice|freezing|wintry/.test(f)) return "snow";
  if (/rain|shower|drizzle/.test(f)) return "rain";
  if (/fog|haze|mist/.test(f)) return "fog";
  if (/wind|breezy|blustery/.test(f)) return "wind";
  if (/cloud|overcast/.test(f) && !/partly|mostly sunny/.test(f)) return "cloud";
  return "sun";
}

/** Work-day summary and plain-language tips from hourly periods (first = now). */
export function summarize(periods: Period[], timeZone: string, alerts: string[] = []): Weather | null {
  const now = periods[0];
  if (!now) return null;
  // The work day: the rest of today until 7 PM, or tomorrow 6 AM–7 PM once it's 5 PM or later.
  const parts = (iso: string) => {
    const f = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit", hour: "numeric", hourCycle: "h23" }).formatToParts(new Date(iso));
    const get = (t: string) => f.find((x) => x.type === t)?.value ?? "";
    return { date: `${get("year")}-${get("month")}-${get("day")}`, hour: Number(get("hour")) };
  };
  const n = parts(now.startTime);
  const tomorrow = n.hour >= 17;
  const later = periods.slice(0, 40).map((p) => ({ p, ...parts(p.startTime) }));
  const targetDate = tomorrow ? later.find((x) => x.date !== n.date)?.date : n.date;
  let day = later.filter((x) => x.date === targetDate && x.hour >= (tomorrow ? 6 : 0) && x.hour <= 19).map((x) => x.p);
  if (day.length === 0) day = periods.slice(0, 12);
  const temps = day.map((p) => p.temperature);
  const pops = day.map((p) => p.probabilityOfPrecipitation?.value ?? 0);
  const high = Math.max(...temps);
  const low = Math.min(...temps);
  const rainChance = Math.max(...pops);
  const wind = Math.max(...day.map((p) => mph(p.windSpeed)));
  const text = day.map((p) => p.shortForecast.toLowerCase()).join(" | ");
  const at = (p: Period | undefined) => (p ? new Intl.DateTimeFormat("en-US", { timeZone, hour: "numeric" }).format(new Date(p.startTime)) : "");
  const firstWet = day.find((p) => (p.probabilityOfPrecipitation?.value ?? 0) >= 40);

  const tips: Tip[] = [];
  if (low <= 32) tips.push({ level: "danger", text: `Freezing (${low}°F). Watch for ice on bridges and overpasses, drive slow, and keep hoses and valves from freezing.` });
  else if (low <= 36 && rainChance >= 30) tips.push({ level: "danger", text: "Near freezing with rain: icy patches possible on bridges and overpasses." });
  if (/snow|sleet|freezing rain|ice/.test(text)) tips.push({ level: "danger", text: "Snow or ice in the forecast. Expect slick roads and allow extra time." });
  if (/thunder/.test(text)) tips.push({ level: "warning", text: "Thunderstorms possible. Stop outside work and get in the truck when there's lightning." });
  if (rainChance >= 50) tips.push({ level: "warning", text: `Rain likely${firstWet ? ` from about ${at(firstWet)}` : ""}. Pack rain gear and boots; roads will be slick.` });
  else if (rainChance >= 25) tips.push({ level: "info", text: `Chance of rain (${rainChance}%)${firstWet ? ` around ${at(firstWet)}` : ""}. Keep rain gear in the truck.` });
  if (wind >= 20) tips.push({ level: "warning", text: `Windy (up to ${wind} mph). Secure lids and hoses, and watch high-profile driving.` });
  if (/fog/.test(text)) tips.push({ level: "info", text: "Fog: use low beams and leave extra following distance." });
  if (high >= 95) tips.push({ level: "warning", text: `Very hot (${high}°F). Light clothes, drink water often, and take shade breaks.` });
  else if (high >= 88) tips.push({ level: "info", text: `Hot (${high}°F). Wear light clothes and bring plenty of water.` });
  if (low > 32 && low <= 45) tips.push({ level: "info", text: "Cold: wear a jacket, gloves and layers." });
  else if (low > 45 && low <= 58) tips.push({ level: "info", text: "Cool morning: bring a light jacket." });

  return {
    now: { temp: now.temperature, forecast: now.shortForecast, kind: kindOf(now.shortForecast), windMph: mph(now.windSpeed) },
    label: tomorrow ? "Tomorrow" : "Today",
    high,
    low,
    rainChance,
    tips: tips.slice(0, 4),
    alerts,
  };
}

export async function todaysWeather(): Promise<Weather | null> {
  try {
    const tz = await companyTimeZone();
    const pt = `${HOUSTON.lat},${HOUSTON.lng}`;
    const point = await nws<{ properties: { forecastHourly: string } }>(`/points/${pt}`, 86_400);
    const [hourly, alerts] = await Promise.all([
      nws<{ properties: { periods: Period[] } }>(point.properties.forecastHourly, 1800),
      nws<{ features: { properties: { event: string; headline?: string } }[] }>(`/alerts/active?point=${pt}`, 900).catch(() => ({ features: [] })),
    ]);
    const events = [...new Set(alerts.features.map((f) => f.properties.event))].slice(0, 3);
    return summarize(hourly.properties.periods, tz, events);
  } catch (err) {
    logger.warn("weather.failed", { error: err instanceof Error ? err.message : String(err) });
    return null;
  }
}
