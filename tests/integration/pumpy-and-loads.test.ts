import { beforeAll, describe, expect, it, vi } from "vitest";
import { prisma, resetDb, seedRbac, staff, driver, org, customer, job, sentInvoice, today } from "./helpers";
import { clearLoads, unallocatedLoads } from "@/server/services/disposal";
import { runTool, toolsFor } from "@/server/assistant/tools";

vi.hoisted(() => { process.env.ANTHROPIC_API_KEY = "test-key"; });
const createMock = vi.hoisted(() => vi.fn());
vi.mock("@anthropic-ai/sdk", () => ({ default: class { beta = { messages: { create: createMock } }; } }));

describe("clearing already-dumped loads", () => {
  it("hides the chosen loads from the dump form and nothing else", async () => {
    await resetDb();
    await seedRbac();
    const D = await driver();
    const { locations } = await org("Pho Place", { locations: 1 });
    const mk = async () => {
      const j = await job(locations[0]!.id, { driverId: D.driver.id, vehicleId: D.vehicle.id });
      return prisma.job.update({ where: { id: j.id }, data: { status: "COMPLETED", completedAt: new Date() } });
    };
    const [a, b] = [await mk(), await mk()];
    expect((await unallocatedLoads(D.vehicle.id)).map((l) => l.id).sort()).toEqual([a.id, b.id].sort());

    const admin = await staff("admin");
    expect(await clearLoads(admin, [a.id])).toBe(1);
    expect((await unallocatedLoads(D.vehicle.id)).map((l) => l.id)).toEqual([b.id]);
    expect((await prisma.job.findUniqueOrThrow({ where: { id: a.id } })).status).toBe("COMPLETED");
    await expect(clearLoads(D.actor, [b.id])).rejects.toThrow();
  });
});

describe("Pumpy", () => {
  let admin: Awaited<ReturnType<typeof staff>>, D: Awaited<ReturnType<typeof driver>>, mine: Awaited<ReturnType<typeof org>>, other: Awaited<ReturnType<typeof org>>;
  beforeAll(async () => {
    await resetDb();
    await seedRbac();
    admin = await staff("admin");
    D = await driver();
    mine = await org("Kwik Hot Chicken", { locations: 1 });
    other = await org("Lava Lounge", { locations: 1 });
    await job(mine.locations[0]!.id, { driverId: D.driver.id, vehicleId: D.vehicle.id, date: today() });
    await job(other.locations[0]!.id, { date: today() });
    await sentInvoice(mine.org.id, mine.locations[0]!.id, 45000);
    await sentInvoice(other.org.id, other.locations[0]!.id, 99000);
  });

  it("gives each kind of person only their own tools", async () => {
    const names = (a: Parameters<typeof toolsFor>[0]) => toolsFor(a).map((t) => t.def.name);
    expect(names(admin)).toEqual(expect.arrayContaining(["search_portal", "route_for_day", "list_invoices", "find_documents"]));
    expect(names(D.actor)).toEqual(["my_route"]);
    const c = await customer(mine.org.id, "ORG_ADMIN");
    expect(names(c)).toEqual(["my_upcoming_services", "my_open_invoices", "my_locations"]);
  });

  it("looks up the day's route and customers for staff", async () => {
    const route = JSON.parse((await runTool(admin, "route_for_day", {})).content);
    expect(route.stops.map((s: { location: string }) => s.location).sort()).toEqual(["Kwik Hot Chicken #1", "Lava Lounge #1"]);
    const found = JSON.parse((await runTool(admin, "search_portal", { query: "Kwik" })).content);
    expect(found[0].rows[0].href).toBe(`/admin/customers/${mine.org.id}`);
  });

  it("shows a driver only their own stops", async () => {
    const route = JSON.parse((await runTool(D.actor, "my_route", {})).content);
    expect(route.stops).toHaveLength(1);
    expect(route.stops[0].link).toMatch(/^\/driver\/jobs\//);
    expect((await runTool(D.actor, "route_for_day", {})).isError).toBe(true);
  });

  it("shows a customer only their own invoices", async () => {
    const c = await customer(mine.org.id, "ORG_ADMIN");
    const r = JSON.parse((await runTool(c, "my_open_invoices", {})).content);
    expect(r.invoices.map((i: { balance: string }) => i.balance)).toEqual(["$450.00"]);
    expect((await runTool(c, "search_portal", { query: "Lava" })).isError).toBe(true);
  });

  it("answers bad tool input with an error instead of throwing", async () => {
    expect(await runTool(admin, "customer_overview", { customer_id: "nope" })).toMatchObject({ isError: true, content: expect.stringMatching(/Invalid input/) });
  });

  it("runs the tool loop and returns the final answer", async () => {
    const { askPumpy } = await import("@/server/assistant/run");
    createMock
      .mockResolvedValueOnce({ stop_reason: "tool_use", content: [{ type: "tool_use", id: "t1", name: "route_for_day", input: {} }] })
      .mockResolvedValueOnce({ stop_reason: "end_turn", content: [{ type: "text", text: "Two stops today." }] });
    expect(await askPumpy(admin, [{ role: "user", text: "What's on today's route?" }])).toBe("Two stops today.");
    const second = createMock.mock.calls[1]![0];
    expect(second.model).toBe("claude-opus-5-5");
    expect(second.messages.at(-1).content[0]).toMatchObject({ type: "tool_result", tool_use_id: "t1", is_error: false });
  });
});
