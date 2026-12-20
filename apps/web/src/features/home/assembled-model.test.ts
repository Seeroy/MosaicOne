import { describe, expect, test } from "bun:test";
import type { HomeBuiltWidget } from "@mosaic/api-client";
import { delayAfterChange, modulesOf } from "./assembled-model";

const widget = (...tools: string[]): HomeBuiltWidget => ({
  id: "own.018f0000-0000-7000-8000-000000000001",
  title: "Acme",
  everyMinutes: 15,
  sources: tools.map((tool, index) => ({ as: `s${index}`, tool, input: {} })),
  blocks: [{ type: "text", text: "Acme" }],
});

describe("assembled widgets", () => {
  test("listen to the modules they read, and to all of them when they read the core", () => {
    expect(modulesOf(widget("tasks.search", "tasks.lists", "notes.search"))).toEqual([
      "tasks",
      "notes",
    ]);
    expect(modulesOf(widget("tasks.search", "calendar_list"))).toBeNull();
  });

  test("are asked after a change no sooner than the floor", () => {
    const data = { computedAt: new Date(10_000), floorSeconds: 15 };
    expect(delayAfterChange(data, 12_000)).toBe(13_000);
    expect(delayAfterChange(data, 60_000)).toBe(500);
    expect(delayAfterChange(undefined, 0)).toBe(500);
  });
});
