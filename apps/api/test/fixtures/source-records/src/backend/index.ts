import { defineBackend, defineTool, defineView } from "@mosaic/sdk";
import { z } from "zod";

export default defineBackend({
  activate(ctx) {
    ctx.tools.register([
      defineTool({
        name: "records.ask",
        label: { ru: "records.ask", en: "records.ask" },
        description: "Call an export of another module as this one",
        kind: "write",
        input: z.object({ module: z.string(), fn: z.string(), args: z.unknown() }),
        preview: ({ input }) => Promise.resolve({ kind: "summary", text: input.fn }),
        run: ({ input, ctx: run }) =>
          ctx.modules.call(input.module, input.fn, input.args, { userId: run.userId }),
      }),
      defineTool({
        name: "records.pokes",
        label: { ru: "records.pokes", en: "records.pokes" },
        description: "How many times a change of a task was announced",
        kind: "read",
        input: z.object({}),
        run: async ({ ctx: run }) => ({ pokes: (await ctx.kv.get(run.userId, "pokes")) ?? 0 }),
      }),
    ]);
    ctx.events.on("mosaic.tasks/tasks.sourced_changed", async ({ userId }) => {
      const before = z
        .number()
        .catch(0)
        .parse(await ctx.kv.get(userId, "pokes"));
      await ctx.kv.set(userId, "pokes", before + 1);
    });
    ctx.views.register([
      defineView({
        id: "records.thing",
        title: { ru: "Запись", en: "Record" },
        params: z.object({ id: z.string().optional() }),
        load: async ({ params }) => params,
        render: (params) => ({ type: "text", text: params.id ?? "" }),
      }),
    ]);
  },
});
