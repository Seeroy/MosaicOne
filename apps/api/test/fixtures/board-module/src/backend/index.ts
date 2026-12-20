import { defineBackend, defineTool, defineView } from "@mosaic/sdk";
import { z } from "zod";

const KEY = "items";
const Items = z.array(z.string()).catch([]);

const button = (label: string, action: Record<string, unknown>) => ({
  type: "button",
  label,
  action,
});

/** A list with one view and a button of every write kind, to test the buttons of views in the chat and in Telegram */
export default defineBackend({
  activate(ctx) {
    const read = async (userId: string): Promise<string[]> =>
      Items.parse(await ctx.kv.get(userId, KEY));
    const write = (userId: string, items: string[]) => ctx.kv.set(userId, KEY, items);
    const drop = async (userId: string, title: string) =>
      write(
        userId,
        (await read(userId)).filter((item) => item !== title),
      );
    const Item = z.object({ title: z.string().min(1) });

    ctx.tools.register([
      defineTool({
        name: "board.add",
        label: { ru: "board.add", en: "board.add" },
        description: "Add an item",
        kind: "read",
        input: Item,
        run: async ({ input, ctx: run }) => {
          await write(run.userId, [...(await read(run.userId)), input.title]);
          return { added: input.title };
        },
      }),
      defineTool({
        name: "board.done",
        label: { ru: "board.done", en: "board.done" },
        description: "Mark an item done",
        kind: "write",
        reversible: true,
        input: Item,
        run: async ({ input, ctx: run }) => {
          await drop(run.userId, input.title);
          return { done: input.title };
        },
        undo: async ({ input, ctx: run }) => {
          await write(run.userId, [...(await read(run.userId)), input.title]);
          return { restored: input.title };
        },
      }),
      defineTool({
        name: "board.archive",
        label: { ru: "board.archive", en: "board.archive" },
        description: "Archive an item",
        kind: "write",
        input: Item,
        preview: async ({ input }) => ({ kind: "summary", text: `Archive ${input.title}` }),
        run: async ({ input, ctx: run }) => {
          await drop(run.userId, input.title);
          return { archived: input.title };
        },
      }),
      defineTool({
        name: "board.clear",
        label: { ru: "board.clear", en: "board.clear" },
        description: "Delete every item",
        kind: "destructive",
        input: z.object({}),
        preview: async () => ({ kind: "summary", text: "Delete every item" }),
        run: async ({ ctx: run }) => {
          await write(run.userId, []);
          return { cleared: true };
        },
      }),
    ]);

    ctx.views.register([
      defineView({
        id: "board.list",
        params: z.object({}),
        widget: { kind: "list", maxItems: 6 },
        load: async ({ ctx: run }) => read(run.userId),
        render: (items) => ({
          type: "card",
          title: "Board",
          sub: `${items.length} items`,
          children: [
            {
              type: "list",
              items: items.map((title) => ({
                type: "row",
                title,
                actions: [
                  button("Done", { tool: "board.done", input: { title } }),
                  button("Archive", { tool: "board.archive", input: { title } }),
                ],
              })),
            },
          ],
          actions: [
            button("Clear", { tool: "board.clear", input: {} }),
            button("Summary", { open: "board.summary", params: {} }),
            button("Foreign", { tool: "ping.stamp", input: { text: "x" } }),
          ],
          footer: { type: "link", label: "Open", to: "/m/board" },
        }),
      }),
      defineView({
        id: "board.summary",
        params: z.object({}),
        load: async ({ ctx: run }) => (await read(run.userId)).length,
        render: (count) => ({ type: "stat", label: "Items", value: String(count) }),
      }),
    ]);
  },
});
