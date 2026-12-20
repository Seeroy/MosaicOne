import { callLine, defineErrors, defineTool } from "@mosaic/sdk";
import { z } from "zod";
import type { ItemsStore } from "./items-store.ts";
import type { Reminding } from "./reminding.ts";
import { At, Id, Title } from "./schemas.ts";
import type { Suggesting } from "./suggesting.ts";
import { LABELS } from "./words.ts";

// each code is declared in `errors` of the manifest and worded in `errors` of both locales
const refuse = defineErrors(["THING_NOT_FOUND"]);
const missing = (id: string) =>
  refuse("THING_NOT_FOUND", {}, `No thing ${id}: look it up with template.list`);

export function itemTools(store: ItemsStore, reminding: Reminding, suggest: Suggesting) {
  const titleOf = async (userId: string, id: string): Promise<string> => {
    const item = await store.get(userId, id);
    if (!item) throw missing(id);
    return item.title;
  };

  const list = defineTool({
    name: "template.list",
    label: LABELS.list,
    description: "The owner's list of things, newest first",
    kind: "read",
    lookup: true,
    input: z.object({}),
    run: async ({ ctx }) => ({ items: await store.list(ctx.userId) }),
  });

  const add = defineTool({
    name: "template.add",
    label: LABELS.add,
    description: "Add a thing to the list. Runs at once and can be undone for ten minutes",
    kind: "write",
    reversible: true,
    input: z.object({ title: Title }),
    run: ({ input, ctx }) => store.add(ctx.userId, input.title),
    undo: async ({ input, ctx }) => {
      const id = await store.newest(ctx.userId, input.title);
      return { removed: id === null ? false : await store.remove(ctx.userId, id) };
    },
  });

  const remind = defineTool({
    name: "template.remind",
    label: LABELS.remind,
    // without a summary the hub puts the most telling text of the input after the label; an id says nothing
    summary: async ({ input, ctx }) =>
      callLine(LABELS.remind, ctx.locale, await titleOf(ctx.userId, input.id)),
    description:
      "Set a reminder about a thing of the list, through the reminders module. Can be undone",
    kind: "write",
    reversible: true,
    input: z.object({
      id: Id.describe("Id from template.list"),
      at: At.describe("Wall-clock time in the owner's zone"),
    }),
    run: async ({ input, ctx }) => {
      const item = await store.get(ctx.userId, input.id);
      if (!item) throw missing(input.id);
      return { reminderId: await reminding.add(ctx.userId, item, input.at) };
    },
    undo: async ({ input, ctx }) => ({
      removed: await reminding.remove(ctx.userId, input.id, input.at),
    }),
  });

  const step = defineTool({
    name: "template.step",
    label: LABELS.step,
    summary: async ({ input, ctx }) =>
      callLine(LABELS.step, ctx.locale, await titleOf(ctx.userId, input.id)),
    description: "Ask the owner's fast model for a first step towards a thing of the list",
    kind: "read",
    input: z.object({ id: Id.describe("Id from template.list") }),
    run: async ({ input, ctx }) => {
      const item = await store.get(ctx.userId, input.id);
      if (!item) throw missing(input.id);
      return suggest(ctx.userId, item);
    },
  });

  const remove = defineTool({
    name: "template.remove",
    label: LABELS.remove,
    summary: async ({ input, ctx }) =>
      callLine(LABELS.remove, ctx.locale, await titleOf(ctx.userId, input.id)),
    description: "Delete a thing from the list. Runs at once and can be undone for ten minutes",
    // what can be brought back needs no card; a `destructive` tool is for what cannot
    kind: "write",
    reversible: true,
    input: z.object({ id: Id.describe("Id from template.list") }),
    run: async ({ input, ctx }) => {
      // a call that removed nothing must not leave an "Undo" that brings an older removal back
      if (!(await store.remove(ctx.userId, input.id))) throw missing(input.id);
      return { removed: true };
    },
    undo: async ({ input, ctx }) => ({ restored: await store.restore(ctx.userId, input.id) }),
  });

  return [list, add, remind, step, remove];
}
