import "server-only";
import { prisma } from "../db";
import { integrations } from "../env";
import { truckPositions, type TruckPosition } from "../integrations/tracki";
import { companyTimeZone } from "./settings";
import { keyFromDate, todayKey } from "@/lib/dates";

/** Customers see the truck only on their service day, until their visit is done. */
const LIVE = ["SCHEDULED", "ASSIGNED", "ACCEPTED", "EN_ROUTE", "ARRIVED", "IN_PROGRESS"] as const;

export type CustomerTracking = { active: false } | { active: true; truck: TruckPosition | null; site: { lat: number; lng: number; name: string } | null };

export async function customerTruckForJob(locationIds: string[], jobId: string): Promise<CustomerTracking> {
  if (!integrations.tracki()) return { active: false };
  const job = await prisma.job.findFirst({
    where: { id: jobId, locationId: { in: locationIds } },
    select: { status: true, scheduledDate: true, vehicleId: true, location: { select: { name: true, latitude: true, longitude: true } } },
  });
  if (!job || !(LIVE as readonly string[]).includes(job.status)) return { active: false };
  if (keyFromDate(job.scheduledDate) !== todayKey(await companyTimeZone())) return { active: false };
  const trucks = await truckPositions(job.vehicleId);
  // Unassigned jobs use the truck when there is only one.
  const truck = job.vehicleId ? trucks[0] ?? null : trucks.length === 1 ? trucks[0]! : null;
  const site = job.location.latitude != null && job.location.longitude != null ? { lat: job.location.latitude, lng: job.location.longitude, name: job.location.name } : null;
  return { active: true, truck, site };
}
