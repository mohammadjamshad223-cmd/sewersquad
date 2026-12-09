import { beforeEach, describe, expect, it, vi } from "vitest";

vi.hoisted(() => { process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY = "test-key"; });

type Lib = Record<string, unknown>;
let routesLib: Lib = {};
function stubBrowser() {
  const maps = { importLibrary: vi.fn(async (name: string) => (name === "routes" ? routesLib : {})) };
  (globalThis as Record<string, unknown>).window = { google: { maps } };
  (globalThis as Record<string, unknown>).document = {
    createElement: () => ({}),
    head: { appendChild: () => setTimeout(() => (globalThis as { window: { __ssMapsReady: () => void } }).window.__ssMapsReady(), 0) },
  };
}

const A = { lat: 29.7, lng: -95.4 }, B = { lat: 29.75, lng: -95.45 }, C = { lat: 29.8, lng: -95.5 };

describe("drivingPath", () => {
  beforeEach(() => { vi.resetModules(); stubBrowser(); });

  it("uses the Routes API path through the stops in order", async () => {
    const computeRoutes = vi.fn(async (req: Record<string, unknown>) => (void req, { routes: [{ path: [A, { lat: 29.72, lng: -95.42 }, B, C] }] }));
    routesLib = { Route: { computeRoutes }, Waypoint: class { constructor(public o: unknown) {} } };
    const { drivingPath } = await import("@/components/maps/google-maps");
    expect(await drivingPath([A, B, C])).toHaveLength(4);
    expect(computeRoutes.mock.calls[0]![0]).toMatchObject({ origin: A, destination: C, travelMode: "DRIVING", fields: ["path"] });
  });

  it("falls back to the Directions service, then explains how to turn directions on", async () => {
    routesLib = {
      Route: { computeRoutes: async () => { throw new Error("PERMISSION_DENIED: Routes API has not been used"); } },
      DirectionsService: class { route = async () => ({ routes: [{ overview_path: [{ lat: () => 1, lng: () => 2 }, { lat: () => 3, lng: () => 4 }] }] }); },
    };
    let { drivingPath } = await import("@/components/maps/google-maps");
    expect(await drivingPath([A, B])).toEqual([{ lat: 1, lng: 2 }, { lat: 3, lng: 4 }]);

    vi.resetModules(); stubBrowser();
    routesLib = { Route: { computeRoutes: async () => { throw new Error("PERMISSION_DENIED"); } } };
    ({ drivingPath } = await import("@/components/maps/google-maps"));
    await expect(drivingPath([A, C])).rejects.toThrow(/Routes API/);
  });
});
