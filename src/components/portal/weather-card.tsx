import { AlertTriangle, Cloud, CloudFog, CloudLightning, CloudRain, Droplets, Info, Snowflake, Sun, Wind } from "lucide-react";
import { todaysWeather, type WeatherKind } from "@/server/services/weather";
import { cn } from "@/lib/utils";

const ICON: Record<WeatherKind, typeof Sun> = { sun: Sun, cloud: Cloud, rain: CloudRain, storm: CloudLightning, snow: Snowflake, fog: CloudFog, wind: Wind };
const TIP_STYLE = { danger: "text-danger", warning: "text-warning", info: "text-muted-foreground" } as const;

/** Houston weather for the work day with what-to-wear / road tips. Renders nothing if the forecast is unavailable. */
export async function WeatherCard({ className }: { className?: string }) {
  const w = await todaysWeather();
  if (!w) return null;
  const Icon = ICON[w.now.kind];
  return (
    <section aria-label="Houston weather" className={cn("rounded-xl border bg-surface px-4 py-3 shadow-card", className)}>
      <div className="flex items-center gap-3">
        <Icon className="size-9 shrink-0 text-brand" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="flex items-baseline gap-2">
            <span className="text-2xl font-semibold tabular-nums">{w.now.temp}°</span>
            <span className="truncate text-[14px]">{w.now.forecast}</span>
          </p>
          <p className="flex flex-wrap gap-x-3 text-[12px] text-muted-foreground">
            <span>{w.label}: H {w.high}° · L {w.low}°</span>
            <span className="flex items-center gap-1"><Droplets className="size-3" aria-hidden />{w.rainChance}% rain</span>
            {w.now.windMph > 0 && <span className="flex items-center gap-1"><Wind className="size-3" aria-hidden />{w.now.windMph} mph</span>}
          </p>
        </div>
      </div>
      {(w.alerts.length > 0 || w.tips.length > 0) && (
        <ul className="mt-2 space-y-1 border-t pt-2 text-[13px] leading-snug">
          {w.alerts.map((a) => (
            <li key={a} className="flex gap-1.5 font-medium text-danger"><AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden />Weather alert: {a}</li>
          ))}
          {w.tips.map((t) => (
            <li key={t.text} className={cn("flex gap-1.5", TIP_STYLE[t.level])}>
              {t.level === "info" ? <Info className="mt-0.5 size-3.5 shrink-0" aria-hidden /> : <AlertTriangle className="mt-0.5 size-3.5 shrink-0" aria-hidden />}
              {t.text}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
