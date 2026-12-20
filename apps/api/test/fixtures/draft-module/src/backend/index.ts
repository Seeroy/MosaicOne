import {
  defineBackend,
  defineEntity,
  defineErrors,
  defineTool,
  defineView,
  ModuleError,
} from "@mosaic/sdk";
import { z } from "zod";

const Note = z.object({
  text: z.string().min(1).max(500),
  color: z.enum(["red", "blue"]).default("blue"),
  pinned: z.boolean().optional(),
});

const Text = z.object({ text: z.string().min(1) });

const refuse = defineErrors(["BOX_FULL", "ADMIN_REQUIRED"]);

/** the ways a module may refuse, for the tests of its error codes */
function refusal(text: string): void {
  if (text === "full")
    throw refuse("BOX_FULL", { limit: 3, name: "<b>Acme</b>", link: "[x](https://acme.test)" });
  if (text === "impersonate") throw refuse("ADMIN_REQUIRED");
  if (text === "undeclared")
    throw new ModuleError("SHELF_GONE", {}, "the shelf sk-abcdefghijklmnop is gone");
  if (text === "forged") throw new ModuleError("mod.notes.NOTE_NOT_FOUND");
}

/** The write paths of a module: drafts of an entity, and writes pressed on its screens, one of each kind */
export default defineBackend({
  activate(ctx) {
    const keep = (userId: string, text: string, value: unknown): Promise<void> =>
      ctx.kv.set(userId, `note:${text}`, z.json().parse(value));

    ctx.entities.register(
      defineEntity({
        name: "note",
        title: { ru: "Заметка Acme", en: "Acme note" },
        schema: Note,
        card: `${ctx.slug}.noteCard`,
        evaluate: async ({ userId }, payload) =>
          (await ctx.kv.get(userId, `note:${payload.text}`)) === null
            ? {}
            : { duplicateOf: payload.text, note: "Already kept" },
        commit: async ({ userId }, payload) => {
          if (payload.text === "explode") throw new Error("the disk is full");
          await keep(userId, payload.text, payload);
          return { id: payload.text };
        },
      }),
    );

    ctx.views.register([
      defineView({
        id: `${ctx.slug}.noteCard`,
        params: Note,
        load: async ({ params }) => params,
        render: (data) => ({ type: "text", text: data.text }),
      }),
    ]);

    ctx.export.register(async ({ userId, timeZone }) => {
      if (await ctx.kv.get(userId, "export:fail")) throw new Error("the index is broken");
      const notes = await ctx.kv.list(userId, "note:");
      return {
        data: { notes: notes.length },
        files: [{ path: "notes/kept.md", content: notes.join("\n") }],
        calendar: [{ type: "todo", uid: "t1", title: "Water the plants", timeZone }],
      };
    });

    const say = { ru: "Команда Acme", en: "Acme command" };
    ctx.commands.register({
      name: "say",
      description: say,
      run: async ({ args, ctx: owner }) => ({
        reply: `${args} (${(await ctx.kv.list(owner.userId, "pin:")).join(",")})`,
      }),
    });
    for (const [name, tool] of [
      ["pin", `${ctx.slug}.pin`],
      ["wipe", `${ctx.slug}.wipe`],
      ["borrow", "tasks.create"],
    ] as const)
      ctx.commands.register({
        name,
        description: say,
        run: async ({ args }) => ({ tool, input: { text: args, title: args } }),
      });
    ctx.commands.register({
      name: "boom",
      description: say,
      run: async () => {
        throw new Error("the index is broken");
      },
    });

    ctx.tools.register([
      defineTool({
        name: `${ctx.slug}.plan`,
        label: { ru: `${ctx.slug}.plan`, en: `${ctx.slug}.plan` },
        description: "Put an event on the calendar",
        kind: "read",
        input: z.object({ title: z.string(), start: z.string(), end: z.string() }),
        run: async ({ input, ctx: run }) => ctx.calendar.createEvent(run.userId, input),
      }),
      defineTool({
        name: `${ctx.slug}.replan`,
        label: { ru: `${ctx.slug}.replan`, en: `${ctx.slug}.replan` },
        description: "Rename or remove an event",
        kind: "read",
        input: z.object({ eventId: z.string(), title: z.string().optional() }),
        run: async ({ input, ctx: run }) => {
          await (input.title === undefined
            ? ctx.calendar.deleteEvent(run.userId, input.eventId)
            : ctx.calendar.updateEvent(run.userId, input.eventId, { title: input.title }));
          return { done: true };
        },
      }),
      defineTool({
        name: `${ctx.slug}.agenda`,
        label: { ru: `${ctx.slug}.agenda`, en: `${ctx.slug}.agenda` },
        description: "The calendars, the events and the free time of a day",
        kind: "read",
        input: z.object({ from: z.string(), to: z.string() }),
        run: async ({ input, ctx: run }) => ({
          calendars: await ctx.calendar.calendars(run.userId),
          events: await ctx.calendar.events({ userId: run.userId, ...input }),
          free: await ctx.calendar.freeSlots({
            userId: run.userId,
            ...input,
            minutes: 60,
            dayStart: "09:00",
            dayEnd: "18:00",
          }),
        }),
      }),
      defineTool({
        name: `${ctx.slug}.propose`,
        label: { ru: `${ctx.slug}.propose`, en: `${ctx.slug}.propose` },
        description: "Propose a note without writing it",
        kind: "read",
        input: Text,
        run: async ({ input, ctx: run }) =>
          ctx.drafts.create({ userId: run.userId, entity: "note", payload: { text: input.text } }),
      }),
      defineTool({
        name: `${ctx.slug}.lookup`,
        label: { ru: `${ctx.slug}.lookup`, en: `${ctx.slug}.lookup` },
        description: "What became of a draft",
        kind: "read",
        input: z.object({ id: z.string(), discard: z.boolean().optional() }),
        run: async ({ input, ctx: run }) => ({
          discarded: input.discard === true && (await ctx.drafts.discard(run.userId, input.id)),
          draft: await ctx.drafts.get(run.userId, input.id),
        }),
      }),
      defineTool({
        name: `${ctx.slug}.pin`,
        label: { ru: `${ctx.slug}.pin`, en: `${ctx.slug}.pin` },
        description: "Pin a note",
        kind: "write",
        reversible: true,
        input: Text,
        run: async ({ input, ctx: run }) => {
          refusal(input.text);
          await ctx.kv.set(run.userId, `pin:${input.text}`, true);
          return { pinned: input.text };
        },
        undo: async ({ input, ctx: run }) => {
          await ctx.kv.delete(run.userId, `pin:${input.text}`);
          return null;
        },
      }),
      defineTool({
        name: `${ctx.slug}.wipe`,
        label: { ru: `${ctx.slug}.wipe`, en: `${ctx.slug}.wipe` },
        description: "Delete a note",
        kind: "destructive",
        input: Text,
        preview: async ({ input }) => ({ kind: "summary", text: `Delete ${input.text}` }),
        run: async ({ input, ctx: run }) => ({
          deleted: await ctx.kv.delete(run.userId, `note:${input.text}`),
        }),
      }),
    ]);
  },
});
