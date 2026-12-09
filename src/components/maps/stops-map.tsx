"use client";

import * as React from "react";
import { Loader2, MapPinOff } from "lucide-react";
import { drivingPath, loadGoogleMaps, onMapsAuthFailure, RouteUnavailableError, type GMap, type LatLng } from "./google-maps";

export type MapPoint = { id: string; lat: number; lng: number; title: string; subtitle?: string; color: string; href?: string; /** Short marker label, e.g. the stop number. */ label?: string; /** Finished stops are shown but left out of the driving route. */ done?: boolean };

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/** Google map with one colored dot per point; click a dot for its name and a link. */
/** `route` draws the driving route along the roads: from the live truck (when known) through the unfinished stops in order. */
/** `liveUrl` returns `{ trucks: TruckFix[] }`; the trucks are drawn and refreshed every 30 seconds. */
export function StopsMap({ points, height = 420, label, route = false, liveUrl }: { points: MapPoint[]; height?: number; label: string; route?: boolean; liveUrl?: string }) {
  const ref = React.useRef<HTMLDivElement>(null);
  const mapRef = React.useRef<{ map: GMap; g: Awaited<ReturnType<typeof loadGoogleMaps>> } | null>(null);
  const trucks = useLiveTrucks(liveUrl);
  const [state, setState] = React.useState<"loading" | "ready" | "error">("loading");
  const [error, setError] = React.useState("");
  const [routeNote, setRouteNote] = React.useState<string | null>(null);
  const key = `${route}|` + points.map((p) => `${p.id}:${p.lat},${p.lng}:${p.color}:${p.label ?? ""}`).join("|");

  React.useEffect(() => onMapsAuthFailure((why) => {
    setState("error");
    setError(why);
  }), []);

  React.useEffect(() => {
    let cancelled = false;
    const markers: { setMap(m: GMap | null): void }[] = [];
    loadGoogleMaps()
      .then((g) => {
        if (cancelled || !ref.current) return;
        const map = new g.Map(ref.current, {
          mapTypeControl: false,
          streetViewControl: false,
          fullscreenControl: true,
          clickableIcons: false,
          gestureHandling: "cooperative",
          // Quiet basemap so the stops stand out.
          styles: [
            { featureType: "poi", stylers: [{ visibility: "off" }] },
            { featureType: "transit", stylers: [{ visibility: "off" }] },
            { featureType: "road", elementType: "labels.icon", stylers: [{ visibility: "off" }] },
          ],
        });
        const info = new g.InfoWindow();
        mapRef.current = { map, g };
        const bounds = new g.LatLngBounds();
        for (const p of points) {
          const m = new g.Marker({
            map,
            position: { lat: p.lat, lng: p.lng },
            title: p.title,
            icon: { path: g.SymbolPath.CIRCLE, scale: p.label ? 12 : 8, fillColor: p.color, fillOpacity: 1, strokeColor: "#ffffff", strokeWeight: 2 },
            ...(p.label ? { label: { text: p.label, color: "#ffffff", fontSize: "12px", fontWeight: "700" } } : {}),
          });
          m.addListener("click", () => {
            info.setContent(
              `<div style="font:13px Inter,system-ui,sans-serif;color:#0f172a;max-width:220px"><strong>${escapeHtml(p.title)}</strong>` +
                (p.subtitle ? `<div style="color:#64748b;margin-top:2px">${escapeHtml(p.subtitle)}</div>` : "") +
                (p.href ? `<div style="margin-top:6px"><a href="${escapeHtml(p.href)}" style="color:#002957;font-weight:600">Open</a></div>` : "") +
                `</div>`,
            );
            info.open({ map, anchor: m });
          });
          markers.push(m);
          bounds.extend({ lat: p.lat, lng: p.lng });
        }
        if (points.length === 1) {
          map.setCenter({ lat: points[0]!.lat, lng: points[0]!.lng });
          map.setZoom(15);
        } else if (points.length > 1) map.fitBounds(bounds, 48);
        else {
          map.setCenter({ lat: 29.7604, lng: -95.3698 });
          map.setZoom(10);
        }
        setState((s) => (s === "error" ? s : "ready"));
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        setState("error");
        setError(e instanceof Error ? e.message : "Google Maps could not be loaded.");
      });
    return () => {
      cancelled = true;
      mapRef.current = null;
      markers.forEach((m) => m.setMap(null));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);

  // Driving route. Starts at the truck's position from the first live update (if fresh), so it
  // isn't recomputed every 30 seconds; with no live tracking it starts at the first stop.
  const origin = React.useRef<LatLng | null | undefined>(liveUrl ? undefined : null);
  if (origin.current === undefined && trucks) {
    const t = trucks.find((x) => Date.now() - new Date(x.fixAt).getTime() < 6 * 3600_000);
    origin.current = t ? { lat: t.lat, lng: t.lng } : null;
  }
  const originKey = origin.current === undefined ? "wait" : origin.current ? `${origin.current.lat},${origin.current.lng}` : "none";
  React.useEffect(() => {
    const ctx = mapRef.current;
    if (!route || !ctx || state !== "ready" || originKey === "wait") return;
    const stops = points.filter((p) => !p.done).map((p) => ({ lat: p.lat, lng: p.lng }));
    const seq = origin.current ? [origin.current, ...stops] : stops;
    if (seq.length < 2) return;
    let cancelled = false;
    let lines: { setMap(m: GMap | null): void }[] = [];
    const draw = (path: LatLng[], onRoads: boolean) => {
      const { map, g } = ctx;
      lines = onRoads
        ? [
            new g.Polyline({ map, path, strokeColor: "#ffffff", strokeOpacity: 0.9, strokeWeight: 8, zIndex: 1 }),
            new g.Polyline({ map, path, strokeColor: "#1a73e8", strokeOpacity: 1, strokeWeight: 5, zIndex: 2 }),
          ]
        : [new g.Polyline({ map, path, strokeColor: "#002957", strokeOpacity: 0.55, strokeWeight: 3, geodesic: true, zIndex: 1 })];
    };
    drivingPath(seq)
      .then((path) => {
        if (cancelled) return;
        setRouteNote(null);
        draw(path, true);
      })
      .catch((e: unknown) => {
        if (cancelled) return;
        // Still show the stop order with straight lines.
        setRouteNote(e instanceof RouteUnavailableError ? e.message : "Couldn't load road directions; showing the stop order instead.");
        draw(seq, false);
      });
    return () => {
      cancelled = true;
      lines.forEach((l) => l.setMap(null));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, state, originKey]);

  // Trucks move on the map without redrawing it, so zoom and pan stay where the viewer left them.
  const truckMarkers = React.useRef(new Map<string, { setPosition(p: { lat: number; lng: number }): void; setTitle(t: string): void; setMap(m: GMap | null): void }>());
  const fitted = React.useRef(false);
  React.useEffect(() => {
    const ctx = mapRef.current;
    if (!ctx || state !== "ready" || !trucks) return;
    const { map, g } = ctx;
    const seen = new Set<string>();
    for (const t of trucks) {
      seen.add(t.id);
      const title = `${t.name} · ${ago(t.fixAt)}${t.speedMph ? ` · ${t.speedMph} mph` : ""}`;
      const existing = truckMarkers.current.get(t.id);
      if (existing) {
        existing.setPosition({ lat: t.lat, lng: t.lng });
        existing.setTitle(title);
      } else {
        truckMarkers.current.set(t.id, new g.Marker({ map, position: { lat: t.lat, lng: t.lng }, title, zIndex: 1000, icon: { path: g.SymbolPath.CIRCLE, scale: 14, fillColor: "#ea580c", fillOpacity: 1, strokeColor: "#ffffff", strokeWeight: 3 }, label: { text: "🚚", fontSize: "14px" } }));
      }
    }
    for (const [id, m] of truckMarkers.current) if (!seen.has(id)) { m.setMap(null); truckMarkers.current.delete(id); }
    if (!fitted.current && trucks.length) {
      fitted.current = true;
      const b = new g.LatLngBounds();
      for (const p of points) b.extend({ lat: p.lat, lng: p.lng });
      for (const t of trucks) b.extend({ lat: t.lat, lng: t.lng });
      if (points.length + trucks.length > 1) map.fitBounds(b, 48);
      else { map.setCenter({ lat: trucks[0]!.lat, lng: trucks[0]!.lng }); map.setZoom(13); }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [trucks, state]);

  return (
    <div className="relative overflow-hidden rounded-md border bg-subtle" style={{ height }}>
      <div ref={ref} className="h-full w-full" role="region" aria-label={label} />
      {state === "ready" && trucks && trucks.length > 0 && (
        <div className="absolute left-2 top-2 rounded-md bg-surface/95 px-2.5 py-1.5 text-[12px] shadow-card">
          {trucks.map((t) => <p key={t.id}><span className="font-medium">🚚 {t.name}</span> · updated {ago(t.fixAt)}{t.speedMph ? ` · ${t.speedMph} mph` : ""}</p>)}
        </div>
      )}
      {state === "ready" && routeNote && (
        <p className="absolute inset-x-2 bottom-2 rounded-md bg-surface/95 px-2.5 py-1.5 text-[12px] text-muted-foreground shadow-card">{routeNote}</p>
      )}
      {state !== "ready" && (
        <div className="absolute inset-0 flex items-center justify-center bg-subtle p-6 text-center text-[13px] text-muted-foreground">
          {state === "loading" ? (
            <span className="flex items-center gap-2"><Loader2 className="h-4 w-4 animate-spin" aria-hidden /> Loading map…</span>
          ) : (
            <span className="flex max-w-sm flex-col items-center gap-2"><MapPinOff className="h-5 w-5" aria-hidden />{error}</span>
          )}
        </div>
      )}
    </div>
  );
}

export type TruckFix = { id: string; name: string; lat: number; lng: number; fixAt: string; speedMph: number | null };

function ago(iso: string) {
  const min = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (min < 1) return "just now";
  if (min < 60) return `${min} min ago`;
  const h = Math.floor(min / 60);
  return h < 24 ? `${h} hr ago` : new Date(iso).toLocaleDateString();
}

/** Poll a truck-position URL every 30 seconds while the page is visible. */
function useLiveTrucks(url?: string) {
  const [trucks, setTrucks] = React.useState<TruckFix[] | null>(null);
  React.useEffect(() => {
    if (!url) return;
    let stop = false;
    const tick = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const res = await fetch(url, { cache: "no-store" });
        // A failed first fetch still counts as "no trucks", so the route can start from the first stop.
        if (!res.ok) return void (!stop && setTrucks((t) => t ?? []));
        const d = (await res.json()) as { trucks?: TruckFix[] };
        if (!stop) setTrucks(d.trucks ?? []);
      } catch {
        if (!stop) setTrucks((t) => t ?? []); // keep the last position
      }
    };
    void tick();
    const id = setInterval(tick, 30_000);
    document.addEventListener("visibilitychange", tick);
    return () => { stop = true; clearInterval(id); document.removeEventListener("visibilitychange", tick); };
  }, [url]);
  return trucks;
}
