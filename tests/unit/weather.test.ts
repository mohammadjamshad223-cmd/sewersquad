import { describe, expect, it, vi } from "vitest";
vi.mock("server-only", () => ({}));
import { kindOf, summarize } from "@/server/services/weather";

const TZ = "America/Chicago";
// Hourly periods starting at a Houston-local hour (CST = UTC-6).
function hours(startHourLocal: number, temps: number[], extra: (i: number) => { pop?: number; forecast?: string; wind?: string } = () => ({})) {
  return temps.map((t, i) => {
    const e = extra(i);
    return {
      startTime: new Date(Date.UTC(2026, 11, 9, startHourLocal + 6 + i)).toISOString(),
      temperature: t,
      probabilityOfPrecipitation: { value: e.pop ?? 0 },
      windSpeed: e.wind ?? "5 mph",
      shortForecast: e.forecast ?? "Sunny",
      isDaytime: true,
    };
  });
}

describe("weather tips", () => {
  it("warns about freezing roads and cold clothes", () => {
    const w = summarize(hours(7, [29, 31, 34, 38, 40, 41]), TZ)!;
    expect(w).toMatchObject({ label: "Today", high: 41, low: 29 });
    expect(w.tips[0]).toMatchObject({ level: "danger", text: expect.stringMatching(/ice on bridges/) });
  });

  it("says when rain is likely to start", () => {
    const w = summarize(hours(8, [60, 62, 64, 65, 66, 66], (i) => (i >= 4 ? { pop: 70, forecast: "Showers And Thunderstorms" } : {})), TZ)!;
    expect(w.rainChance).toBe(70);
    expect(w.tips.map((t) => t.text).join(" ")).toMatch(/Thunderstorms possible.*Rain likely from about 12 PM/);
  });

  it("covers tomorrow's work day in the evening", () => {
    const periods = hours(18, Array.from({ length: 26 }, (_, i) => 70 + (i % 5)));
    expect(summarize(periods, TZ)!.label).toBe("Tomorrow");
  });

  it("flags heat and wind", () => {
    const w = summarize(hours(9, [92, 96, 97], () => ({ wind: "15 to 25 mph" })), TZ)!;
    expect(w.tips.map((t) => t.text).join(" ")).toMatch(/Windy \(up to 25 mph\).*Very hot/);
  });

  it("picks an icon from the forecast", () => {
    expect(kindOf("Chance Light Rain")).toBe("rain");
    expect(kindOf("Patchy Fog")).toBe("fog");
    expect(kindOf("Mostly Sunny")).toBe("sun");
    expect(kindOf("Mostly Cloudy")).toBe("cloud");
  });
});
