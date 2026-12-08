import { requireDriverPage } from "@/server/authz/guards";
import { DriverShell } from "@/components/shell/driver-shell";
import { unreadCount } from "@/server/services/notifications";
import { prisma } from "@/server/db";
import { integrations } from "@/server/env";
import { Pumpy } from "@/components/assistant/pumpy";

export default async function DriverLayout({ children }: { children: React.ReactNode }) {
  const actor = await requireDriverPage();
  const [unread, driver] = await Promise.all([
    unreadCount(actor.userId),
    prisma.driver.findUnique({ where: { id: actor.driverId }, select: { defaultVehicle: { select: { unitNumber: true } } } }),
  ]);
  return (
    <DriverShell driverName={actor.name} truck={driver?.defaultVehicle?.unitNumber ?? null} unread={unread} officeHref={actor.kind === "STAFF" ? "/admin/dashboard" : undefined}>
      {children}
      {integrations.assistant() && <Pumpy audience={actor.kind === "STAFF" ? "staff" : "driver"} className="bottom-[calc(5rem+env(safe-area-inset-bottom))]" />}
    </DriverShell>
  );
}
