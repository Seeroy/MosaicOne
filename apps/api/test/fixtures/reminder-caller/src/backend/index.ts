import { defineBackend, defineTool, defineView } from "@mosaic/sdk";
import { z } from "zod";

export default defineBackend({
  activate(ctx) {
    ctx.tools.register([
      defineTool({
        name: "caller.remind",
        label: { ru: "caller.remind", en: "caller.remind" },
        description: "Set a reminder about a thing of this module",
        kind: "write",
        input: z.object({ id: z.string(), title: z.string(), at: z.string() }),
        preview: ({ input }) => Promise.resolve({ kind: "summary", text: input.title }),
        run: ({ input, ctx: run }) =>
          ctx.modules.call(
            "mosaic.reminders",
            "createFor",
            {
              ref: { module: "acme.caller", entity: "thing", id: input.id },
              title: input.title,
              at: input.at,
            },
            { userId: run.userId },
          ),
      }),
    ]);
    ctx.views.register([
      defineView({
        id: "caller.thing",
        title: { ru: "Вещь", en: "Thing" },
        params: z.object({ id: z.string().optional() }),
        load: async ({ params }) => params,
        render: (params) => ({ type: "text", text: params.id ?? "" }),
      }),
    ]);
  },
});
