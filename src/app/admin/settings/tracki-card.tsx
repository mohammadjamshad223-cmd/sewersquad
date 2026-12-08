import { CheckCircle2, MapPin, XCircle } from "lucide-react";
import { prisma } from "@/server/db";
import { integrations } from "@/server/env";
import { pollTracki, trackiRedirectUri, trackiStatus } from "@/server/integrations/tracki";
import { Card, CardBody, CardHeader } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { formatInstant } from "@/lib/dates";
import { TrackiDisconnect, TrackiLinkForm } from "./tracki-forms";

/** Settings → Integrations: connect the Tracki account and see which truck each tracker is in. */
export async function TrackiCard({ canWrite, result, tz }: { canWrite: boolean; result?: string; tz: string }) {
  const configured = integrations.tracki();
  if (configured) await pollTracki();
  const status = configured ? await trackiStatus() : { connected: false as const };
  const vehicles = await prisma.vehicle.findMany({ where: { status: { not: "OUT_OF_SERVICE" } }, orderBy: { unitNumber: "asc" }, select: { id: true, unitNumber: true, trackiDeviceId: true, lastFixAt: true, lastSpeedMph: true, lastBattery: true } });
  return (
    <Card className="mt-6">
      <CardHeader title="Live truck tracking (Tracki)" description="Shows the truck on the Dispatch Board map, and to customers on their service day until their visit is done." />
      <CardBody className="space-y-4 text-[14px]">
        {result === "connected" && <p className="flex items-center gap-2 font-medium text-success"><CheckCircle2 className="h-4 w-4" /> Tracki connected.</p>}
        {result === "failed" && <p className="flex items-center gap-2 font-medium text-danger"><XCircle className="h-4 w-4" /> Tracki didn&apos;t connect. Try again; if it keeps failing, check the Client ID, Client Secret and Redirect URL in your Tracki developer app.</p>}
        {!configured ? (
          <ol className="list-decimal space-y-1.5 pl-5">
            <li>Sign in at <strong>plus.trackimo.com</strong> with your Tracki account and open <strong>plus.trackimo.com/developer</strong>.</li>
            <li>Create an App. Set its <strong>Redirect URL</strong> to <code className="break-all">{trackiRedirectUri()}</code></li>
            <li>In Vercel → Settings → Environment Variables (Production), add <code>TRACKI_CLIENT_ID</code> and <code>TRACKI_CLIENT_SECRET</code> from that app, then Redeploy.</li>
            <li>Come back here and tap <strong>Connect Tracki</strong>.</li>
          </ol>
        ) : !status.connected ? (
          <div className="flex flex-wrap items-center gap-3">
            {canWrite && <Button asChild><a href="/api/tracki/connect"><MapPin /> Connect Tracki</a></Button>}
            <p className="text-muted-foreground">You&apos;ll sign in to Tracki and allow the portal to read your trackers&apos; locations.</p>
          </div>
        ) : (
          <>
            <p className="flex flex-wrap items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-success" /> Connected {formatInstant(new Date(status.connectedAt), tz)}.
              {canWrite && <><Button asChild size="sm" variant="secondary"><a href="/api/tracki/connect">Reconnect</a></Button><TrackiDisconnect /></>}
            </p>
            {status.error && <p className="text-danger">Last update failed: {status.error}</p>}
            <ul className="divide-y rounded-md border">
              {vehicles.map((v) => (
                <li key={v.id} className="flex flex-wrap items-center justify-between gap-3 px-3 py-2.5">
                  <span>
                    <span className="font-medium">{v.unitNumber}</span>
                    <span className="block text-[12px] text-muted-foreground">
                      {v.trackiDeviceId ? (v.lastFixAt ? `Tracker ${v.trackiDeviceId} · last position ${formatInstant(v.lastFixAt, tz)}${v.lastBattery != null ? ` · battery ${v.lastBattery}%` : ""}` : `Tracker ${v.trackiDeviceId} · no position yet`) : "No tracker linked"}
                    </span>
                  </span>
                  {canWrite && <TrackiLinkForm vehicleId={v.id} deviceId={v.trackiDeviceId ?? ""} />}
                </li>
              ))}
            </ul>
            <p className="text-[12px] text-muted-foreground">With one tracker and one truck they link automatically. Positions refresh every 30 seconds while someone is looking at a map. For a truly live dot, set the tracker&apos;s update frequency in the Tracki app to a short interval (Custom, e.g. every minute); longer intervals use less battery but the dot moves less often.</p>
          </>
        )}
      </CardBody>
    </Card>
  );
}
