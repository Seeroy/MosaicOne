import { describe, expect, test } from "bun:test";
import { z } from "zod";
import type { ModuleCtx } from "./ctx.ts";
import { defineAutomation } from "./automation.ts";
import { defineEntity } from "./entity.ts";
import { ManifestSchema } from "./manifest.ts";
import { defineView } from "./view.ts";

interface NotesDb {
  note: { id: string; title: string };
}

const note = defineEntity<z.ZodObject<{ title: z.ZodString }>, NotesDb>({
  name: "note",
  title: { ru: "Заметка", en: "Note" },
  schema: z.object({ title: z.string() }),
  events: { created: "notes.created" },
  commit: async (_ctx, payload, tx) => {
    const row = await tx
      .insertInto("note")
      .values({ id: "n1", title: payload.title })
      .returning("id")
      .executeTakeFirstOrThrow();
    return { id: row.id };
  },
});

// a typed entity, view and automation must go into the untyped registries of ctx without a cast
export const registrations = (ctx: ModuleCtx): void => {
  ctx.entities.register(note);
  ctx.views.register([
    defineView({
      id: "notes.pinned",
      params: z.object({ limit: z.number().default(3) }),
      load: async ({ params }) => ({ n: params.limit }),
      render: (data, t) => ({ type: "card", title: t("pinned", { n: data.n }) }),
    }),
  ]);
  ctx.automations.register(
    defineAutomation({
      key: "weekly-review",
      title: { ru: "Обзор", en: "Review" },
      trigger: { cron: "0 9 * * 1" },
      params: z.object({ days: z.number().default(7) }),
      run: async ({ params }) => params.days,
    }),
  );
};

describe("defineEntity", () => {
  test("names must be camelCase", () => {
    expect(() => defineEntity({ ...note, name: "Note" })).toThrow("camelCase");
  });

  test("an event type must look like module.action", () => {
    expect(() => defineEntity({ ...note, events: { created: "created" } })).toThrow(
      "module.action",
    );
  });
});

describe("defineView", () => {
  const base = {
    params: z.object({}),
    load: async () => null,
    render: () => ({ type: "card" }),
  };

  test("the id carries the slug of the module", () => {
    expect(() => defineView({ ...base, id: "today" })).toThrow("<slug>.<name>");
    expect(defineView({ ...base, id: "tasks.today" }).id).toBe("tasks.today");
  });

  test("a widget cannot show fewer than one item", () => {
    expect(() =>
      defineView({ ...base, id: "tasks.today", widget: { kind: "list", maxItems: 0 } }),
    ).toThrow("maxItems");
  });
});

describe("defineAutomation", () => {
  const base = {
    title: { ru: "Обзор", en: "Review" },
    run: async () => undefined,
  };

  test("a key is lowercase words", () => {
    expect(() => defineAutomation({ ...base, key: "Weekly", trigger: { manual: true } })).toThrow(
      "lowercase",
    );
  });

  test("a cron rule needs five fields", () => {
    expect(() => defineAutomation({ ...base, key: "weekly", trigger: { cron: "0 9 *" } })).toThrow(
      "five fields",
    );
  });
});

describe("settingsSchema in the manifest", () => {
  const manifest = {
    manifestVersion: 1,
    id: "acme.demo",
    slug: "demo",
    name: { ru: "Демо", en: "Demo" },
    version: "1.0.0",
    description: { ru: "Демо", en: "Demo" },
    author: { name: "Acme" },
    license: "MIT",
    tile: { color: "amber", icon: "star" },
    engines: { mosaic: "*" },
    backend: { entry: "backend/index.js" },
  };
  const autosave = {
    key: "autosave",
    type: "boolean",
    default: true,
    label: { ru: "Сохранять", en: "Save" },
  };

  test("is empty by default and keeps typed fields", () => {
    expect(ManifestSchema.parse(manifest).settingsSchema).toEqual([]);
    expect(
      ManifestSchema.parse({ ...manifest, settingsSchema: [autosave] }).settingsSchema,
    ).toHaveLength(1);
  });

  test("a select needs options and keys are unique", () => {
    const select = { key: "mode", type: "select", label: autosave.label };
    expect(ManifestSchema.safeParse({ ...manifest, settingsSchema: [select] }).success).toBe(false);
    expect(
      ManifestSchema.safeParse({ ...manifest, settingsSchema: [autosave, autosave] }).success,
    ).toBe(false);
  });
});
