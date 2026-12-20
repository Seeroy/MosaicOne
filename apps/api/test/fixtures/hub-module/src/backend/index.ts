import { defineAutomation, defineBackend, defineTool } from "@mosaic/sdk";
import { z } from "zod";

const Item = z.object({ text: z.string() });

/** uses most of `ctx`; the three fixture packages built from it differ only in the manifest, so permissions decide */
export default defineBackend({
  activate(ctx) {
    const add = defineTool({
      name: `${ctx.slug}.add`,
      label: { ru: `${ctx.slug}.add`, en: `${ctx.slug}.add` },
      description: "Add an item",
      kind: "read",
      input: z.object({ text: z.string().min(1) }),
      run: async ({ input, ctx: run }) => {
        const id = crypto.randomUUID();
        await ctx.kv.set(run.userId, `item:${id}`, { text: input.text });
        await ctx.events.emit("hub.added", { id }, { userId: run.userId });
        await ctx.memory.append(run.userId, `- ${input.text}`);
        await ctx.audit.note(run.userId, "item.add", { id });
        return { id };
      },
    });

    const remind = defineTool({
      name: `${ctx.slug}.remind`,
      label: { ru: `${ctx.slug}.remind`, en: `${ctx.slug}.remind` },
      description: "Schedule a reminder",
      kind: "read",
      input: z.object({ at: z.string(), title: z.string() }),
      run: async ({ input, ctx: run }) =>
        ctx.scheduler.at({
          userId: run.userId,
          key: "one",
          at: input.at,
          timeZone: run.timeZone,
          title: input.title,
        }),
    });
    const agenda = defineTool({
      name: `${ctx.slug}.agenda`,
      label: { ru: `${ctx.slug}.agenda`, en: `${ctx.slug}.agenda` },
      description: "What is on the owner's calendar",
      kind: "read",
      input: z.object({ from: z.string(), to: z.string() }),
      run: async ({ input, ctx: run }) => ctx.calendar.events({ userId: run.userId, ...input }),
    });
    ctx.tools.register([add, remind, agenda]);

    ctx.calendar.registerLayer({
      id: "due",
      title: "Due",
      load: async ({ userId, timeZone }) => {
        const moved = await ctx.kv.get(userId, "due:moved");
        const start = typeof moved === "string" ? moved : "2030-01-02T10:00";
        return [
          {
            id: "d1",
            title: `Pay rent (${timeZone})`,
            start,
            end: start,
            allDay: false,
            done: false,
          },
        ];
      },
      // a layer without `resize` is how the calendar learns that its items cannot be stretched
      move: async ({ userId, start }) => {
        await ctx.kv.set(userId, "due:moved", start);
      },
    });

    ctx.search.register({
      id: "items",
      title: "Items",
      search: async ({ userId, query, limit }) => {
        const hits = [];
        for (const key of await ctx.kv.list(userId, "item:")) {
          const item = Item.safeParse(await ctx.kv.get(userId, key));
          if (item.success && item.data.text.toLowerCase().includes(query.toLowerCase())) {
            hits.push({
              id: key.slice("item:".length),
              title: item.data.text,
              path: `/m/${ctx.slug}`,
            });
          }
        }
        return hits.slice(0, limit);
      },
    });

    const record = (key: string) =>
      defineAutomation({
        key,
        title: { ru: `Задача ${key}`, en: `Job ${key}` },
        trigger: { cron: "0 9 * * *" },
        run: async ({ ctx: run }) => {
          await ctx.kv.set(run.userId, `ran:${key}`, { trigger: run.trigger });
          if (key === "digest")
            await ctx.notify.send({ userId: run.userId, title: "Digest ready" });
        },
      });
    ctx.automations.register(record("digest"));
    ctx.automations.register({ ...record("quiet"), defaultMode: "off" });
    ctx.automations.register({ ...record("manual"), trigger: { manual: true } });

    if (ctx.slug === "hubiso") {
      ctx.events.on("acme.hub/hub.added", async (event) => {
        await ctx.kv.set(event.userId, "heard", { id: event.payload["id"] ?? null });
      });
    }
  },
});
