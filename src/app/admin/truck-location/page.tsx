import Link from "next/link";
import { Battery, ExternalLink, MapPinOff, Truck } from "lucide-react";
import { requireStaffPage, hasPermission } from "@/server/authz/guards";
import { prisma } from "@/server/db";
import { integrations } from "@/server/env";
import { pollTracki, trackiStatus } from "@/server/integrations/tracki";
import { companyTimeZone } from "@/server/services/settings";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { PageHeader, EmptyState } from "@/components/ui/misc";
import { StopsMap, type MapPoint } from "@/components/maps/stops-map";
import { dateFromKey, formatInstant, todayKey } from "@/lib/dates";

export const metadata = { title: "Truck Location" };
export const dynamic = "force-dynamic";

/** Where the truck is right now (Tracki), with today's stops for context. Refreshes every 30 s. */
export default async function TruckLocationPage() {
  const actor = await requireStaffPage("jobs.read");
  const canSettings = hasPermission(actor, "settings.read");
  const tz = await companyTimeZone();
  const configured = integrations.tracki();
  if (configured) await pollTracki();
  const status = configured ? await trackiStatus() : { connected: false as const };
  const [trucks, stops] = await Promise.all([
    prisma.vehicle.findMany({ where: { trackiDeviceId: { not: null }, status: { not: "OUT_OF_SERVICE" } }, orderBy: { unitNumber: "asc" }, select: { id: true, unitNumber: true, lastLat: true, lastLng: true, lastFixAt: true, lastSpeedMph: true, lastBattery: true } }),
    prisma.job.findMany({
      where: { scheduledDate: dateFromKey(todayKey(tz)), status: { notIn: ["CANCELLED"] }, location: { latitude: { not: null }, longitude: { not: null } } },
      orderBy: [{ routeOrder: "asc" }, { windowStart: "asc" }],
      select: { id: true, status: true, location: { select: { name: true, addressLine1: true, city: true, latitude: true, longitude: true } } },
    }),
  ]);
  const points: MapPoint[] = stops.map((j, i) => ({
    id: j.id,
    lat: j.location.latitude!,
    lng: j.location.longitude!,
    title: j.location.name,
    subtitle: `${j.location.addressLine1}, ${j.location.city}`,
    color: ["SUBMITTED", "COMPLETED"].includes(j.status) ? "#6b7280" : "#002957",
    done: ["SUBMITTED", "COMPLETED"].includes(j.status),
    label: String(i + 1),
    href: `/admin/jobs/${j.id}`,
  }));

  const ready = configured && status.connected;
  return (
    <div className="space-y-6">
      <PageHeader title="Truck Location" description="Live position from Tracki, refreshed every 30 seconds while this page is open. Numbered dots are today's stops; grey ones are done." />
      {!ready ? (
        <EmptyState
          icon={MapPinOff}
          title={configured ? "Tracki isn't connected yet" : "Truck tracking isn't set up"}
          description="Connect your Tracki account in Settings → Integrations to see the truck here."
          action={canSettings ? <Link href="/admin/settings?tab=integrations" className="text-[14px] font-medium text-brand hover:underline">Open Settings → Integrations</Link> : undefined}
        />
      ) : (
        <>
          {"error" in status && status.error && <p className="rounded-md border border-danger/30 bg-danger-soft px-3 py-2 text-[13px] text-danger">Last update from Tracki failed: {status.error}</p>}
          {integrations.maps() ? (
            <StopsMap route points={points} height={520} label="Live truck location and today's stops" liveUrl="/api/tracking/trucks" />
          ) : (
            <p className="text-[13px] text-muted-foreground">Add a Google Maps key to see the map. The truck&apos;s position is listed below.</p>
          )}
          <Card>
            <CardHeader title="Trucks" />
            <CardBody className="p-0">
              <ul className="divide-y">
                {trucks.map((t) => (
                  <li key={t.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-[14px]">
                    <span className="flex items-center gap-3">
                      <Truck className="h-5 w-5 text-brand" aria-hidden />
                      <span>
                        <span className="font-medium">{t.unitNumber}</span>
                        <span className="block text-[12px] text-muted-foreground">
                          {t.lastFixAt ? `Last position ${formatInstant(t.lastFixAt, tz)}` : "No position yet"}
                          {t.lastSpeedMph ? ` · ${t.lastSpeedMph} mph` : t.lastFixAt ? " · parked" : ""}
                        </span>
                      </span>
                    </span>
                    <span className="flex items-center gap-4 text-[13px]">
                      {t.lastBattery != null && <span className="flex items-center gap-1 text-muted-foreground"><Battery className="h-4 w-4" aria-hidden />{t.lastBattery}%</span>}
                      {t.lastLat != null && t.lastLng != null && (
                        <a href={`https://www.google.com/maps/search/?api=1&query=${t.lastLat},${t.lastLng}`} target="_blank" rel="noreferrer" className="flex items-center gap-1 font-medium text-brand hover:underline">
                          Open in Google Maps <ExternalLink className="h-3.5 w-3.5" aria-hidden />
                        </a>
                      )}
                    </span>
                  </li>
                ))}
                {trucks.length === 0 && <li className="px-4 py-6 text-center text-[13px] text-muted-foreground">No tracker is linked to a truck yet. Link it in Settings → Integrations.</li>}
              </ul>
            </CardBody>
          </Card>
        </>
      )}
    </div>
  );
}
