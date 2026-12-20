import { afterAll, beforeAll, describe, expect, setDefaultTimeout, test } from "bun:test";
import { ModuleManager } from "@mosaic/module-runtime";
import { z } from "zod";
import { type ApiHarness, startApi, signIn } from "./harness.ts";

setDefaultTimeout(60_000);

let api: ApiHarness;
let manager: ModuleManager;
let userId = "";

const Created = z.object({ eventId: z.string() });
const Agenda = z.object({
  calendars: z.array(z.object({ isDefault: z.boolean() })),
  events: z.array(z.object({ title: z.string() })),
  free: z.array(z.object({ start: z.string(), end: z.string() })),
});
const day = { from: "2030-02-01T00:00:00.000Z", to: "2030-02-02T00:00:00.000Z" };
const context = () => ({ userId, locale: "ru", timeZone: "UTC" });

beforeAll(async () => {
  api = await startApi({ worker: true });
  await signIn(api);
  userId = String((await api.admin.query('SELECT id FROM "user" LIMIT 1')).rows[0]?.id);
  await api.admin.query("UPDATE \"user\" SET timezone = 'UTC' WHERE id = $1", [userId]);
  for (const [name, trust] of [
    ["draft-module", "trusted"],
    ["draft-isolated-module", "isolated"],
  ] as const) {
    const folder = new URL(`./fixtures/${name}/`, import.meta.url).pathname;
    expect(await api.installModule(folder, trust)).toBe("active");
  }
  manager = api.app.get(ModuleManager, { strict: false });
  for (let attempt = 0; attempt < 120 && !manager.contribution("draftiso"); attempt += 1) {
    await Bun.sleep(250);
  }
}, 240_000);

afterAll(async () => {
  await api?.stop();
}, 60_000);

const call = (tool: string, input: unknown): Promise<unknown> =>
  manager.callTool(tool, input, context());

describe.each(["draftbox", "draftiso"])("ctx.calendar of %s", (slug) => {
  test("a module writes events, reads the free time and changes only its own", async () => {
    const own = Created.parse(
      await call(`${slug}.plan`, {
        title: `Visit ${slug}`,
        start: "2030-02-01T10:00",
        end: "2030-02-01T11:00",
      }),
    );
    const owners = await api.admin.query(
      "INSERT INTO calendar_event (user_id, calendar_id, title, start_local, end_local, time_zone, starts_at, ends_at, updated_at) SELECT user_id, id, 'Mine', '2030-02-01T15:00', '2030-02-01T16:00', 'UTC', '2030-02-01T15:00Z', '2030-02-01T16:00Z', now() FROM calendar WHERE user_id = $1 LIMIT 1 RETURNING id",
      [userId],
    );
    const ownersId = String(owners.rows[0]?.id);

    const agenda = Agenda.parse(await call(`${slug}.agenda`, day));
    expect(agenda.calendars.some((calendar) => calendar.isDefault)).toBe(true);
    expect(agenda.events.map((event) => event.title)).toContain(`Visit ${slug}`);
    expect(agenda.free[0]).toEqual({
      start: "2030-02-01T09:00:00.000Z",
      end: "2030-02-01T10:00:00.000Z",
    });

    for (const input of [{ eventId: ownersId }, { eventId: ownersId, title: "Taken over" }]) {
      await expect(call(`${slug}.replan`, input)).rejects.toThrow("of its own");
    }
    // the other module's event is as foreign as the owner's
    const other = slug === "draftbox" ? "draftiso" : "draftbox";
    await expect(call(`${other}.replan`, { eventId: own.eventId })).rejects.toThrow("of its own");

    await call(`${slug}.replan`, { eventId: own.eventId, title: "Moved" });
    await call(`${slug}.replan`, { eventId: own.eventId });
    const left = await api.admin.query("SELECT title FROM calendar_event WHERE id = ANY($1)", [
      [own.eventId, ownersId],
    ]);
    expect(left.rows).toEqual([{ title: "Mine" }]);
    const audit = await api.admin.query(
      "SELECT action FROM audit_log WHERE action LIKE $1 ORDER BY created_at",
      [`module.${slug}.calendar.%`],
    );
    expect(audit.rows.map((row) => String(row.action).split(".").at(-1))).toEqual([
      "create",
      "update",
      "delete",
    ]);
    await api.admin.query("DELETE FROM calendar_event WHERE id = $1", [ownersId]);
  });
});
