import { defineBackend, defineEntity, defineTool } from "@mosaic/sdk";
import { z } from "zod";

const Wish = z.object({ title: z.string().min(1), when: z.iso.date().optional() });

/** An entity whose saved draft counts as a write, so the hub may ask about it */
export default defineBackend({
  activate(ctx) {
    ctx.entities.register(
      defineEntity({
        name: "wish",
        title: { ru: "Желание Acme", en: "Acme wish" },
        schema: Wish,
        recordedAs: `${ctx.slug}.add`,
        commit: async ({ userId }, payload) => {
          await ctx.kv.set(userId, `wish:${payload.title}`, payload.when ?? "");
          return { id: payload.title };
        },
      }),
    );

    ctx.tools.register([
      defineTool({
        name: `${ctx.slug}.add`,
        label: { ru: `${ctx.slug}.add`, en: `${ctx.slug}.add` },
        description: "Keep a wish",
        kind: "write",
        reversible: true,
        input: Wish,
        run: async ({ input, ctx: run }) => {
          await ctx.kv.set(run.userId, `wish:${input.title}`, input.when ?? "");
          return { id: input.title };
        },
        undo: async ({ input, ctx: run }) => {
          await ctx.kv.delete(run.userId, `wish:${input.title}`);
          return null;
        },
      }),
      defineTool({
        name: `${ctx.slug}.date`,
        label: { ru: `${ctx.slug}.date`, en: `${ctx.slug}.date` },
        description: "Set the day of a wish",
        kind: "write",
        reversible: true,
        input: z.object({ id: z.string(), when: z.iso.date() }),
        run: async ({ input, ctx: run }) => {
          await ctx.kv.set(run.userId, `wish:${input.id}`, input.when);
          return { id: input.id };
        },
        undo: async ({ input, ctx: run }) => {
          await ctx.kv.set(run.userId, `wish:${input.id}`, "");
          return null;
        },
      }),
    ]);

    ctx.asks.register({
      intakes: [],
      followUps: [],
      missing: [
        {
          id: "when",
          after: `${ctx.slug}.add`,
          field: "when",
          question: { ru: "Когда нужно «{title}»?", en: 'When is "{title}" wanted?' },
          input: "date",
          choices: [{ label: { ru: "Завтра", en: "Tomorrow" }, value: "$tomorrow" }],
          fill: { tool: `${ctx.slug}.date`, input: { id: "{id}" }, field: "when" },
        },
      ],
    });
  },
});
