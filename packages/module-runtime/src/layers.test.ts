import { afterAll, describe, expect, test } from "bun:test";
import { mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { CtxOptions } from "./ctx/options.ts";
import { activateInProcess } from "./in-process.ts";

const dirs: string[] = [];
afterAll(async () => {
  for (const dir of dirs) await rm(dir, { recursive: true, force: true });
});

// layers are registered by `activate`, like in a real package
async function moduleFile(source: string): Promise<string> {
  const dir = await mkdtemp(join(tmpdir(), "mosaic-layers-"));
  dirs.push(dir);
  const file = join(dir, "backend.mjs");
  await writeFile(file, source);
  return file;
}

const options = (process: CtxOptions["process"]): CtxOptions => ({
  id: "acme.demo",
  slug: "demo",
  version: "1.0.0",
  process,
  // the pool connects only when a query runs, and no layer runs one
  databaseUrl: "postgres://demo:demo@127.0.0.1:1/demo",
});

const BACKEND = `
export default {
  activate(ctx) {
    ctx.calendar.registerLayer({
      id: "due",
      title: "Due",
      load: async (range) => [
        { id: "t1", title: "Pay rent (" + range.timeZone + ")", start: "2030-01-02", end: "2030-01-02", allDay: true },
      ],
      move: async (change) => { globalThis.__moved = change; },
    });
    ctx.calendar.registerLayer({ id: "readonly", title: "Read only", load: async () => [] });
  },
};
`;

describe("calendar layers of a module", () => {
  test("registered in activate, listed with what they can do, loaded and moved by id", async () => {
    const instance = await activateInProcess(await moduleFile(BACKEND), options("api"));
    expect(await instance.calendarLayers()).toEqual([
      {
        id: "due",
        title: "Due",
        movable: true,
        resizable: false,
        completable: false,
        hatched: false,
      },
      {
        id: "readonly",
        title: "Read only",
        movable: false,
        resizable: false,
        completable: false,
        hatched: false,
      },
    ]);

    const items = await instance.loadCalendarLayer("due", {
      userId: "u1",
      from: "2030-01-01T00:00:00.000Z",
      to: "2030-01-08T00:00:00.000Z",
      timeZone: "Europe/Moscow",
      locale: "ru",
    });
    expect(items).toEqual([
      {
        id: "t1",
        title: "Pay rent (Europe/Moscow)",
        start: "2030-01-02",
        end: "2030-01-02",
        allDay: true,
      },
    ]);

    const change = {
      userId: "u1",
      itemId: "t1",
      start: "2030-01-03",
      end: "2030-01-03",
      allDay: true,
      timeZone: "Europe/Moscow",
    };
    await instance.changeCalendarLayer("due", "move", change);
    expect(Reflect.get(globalThis, "__moved")).toEqual(change);
    // a layer without a handler for the gesture refuses it instead of silently doing nothing
    await expect(instance.changeCalendarLayer("readonly", "move", change)).rejects.toThrow(
      /cannot be moved/,
    );
    await expect(instance.changeCalendarLayer("due", "resize", change)).rejects.toThrow(
      /cannot be resized/,
    );
    await expect(
      instance.loadCalendarLayer("nope", {
        userId: "u1",
        from: "",
        to: "",
        timeZone: "UTC",
        locale: "en",
      }),
    ).rejects.toThrow(/Unknown calendar layer/);
    await instance.stop();
  });

  test("a layer registered twice is an error, and a host registers layers like any module", async () => {
    const twice = `export default { activate(ctx) {
      ctx.calendar.registerLayer({ id: "a", title: "A", load: async () => [] });
      ctx.calendar.registerLayer({ id: "a", title: "A", load: async () => [] });
    } };`;
    await expect(activateInProcess(await moduleFile(twice), options("api"))).rejects.toThrow(
      /Activation of demo failed/,
    );
    const hosted = await activateInProcess(await moduleFile(BACKEND), options("host"));
    expect(await hosted.calendarLayers()).toHaveLength(2);
    await hosted.stop();
  });
});
