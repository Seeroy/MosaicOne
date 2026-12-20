import {
  defineAutomation,
  type ModuleCtx,
  defineBackend,
  defineTool,
  defineView,
  type JsonObject,
  type JsonValue,
  ModuleError,
} from "@mosaic/sdk";
import { z } from "zod";

const OWNER = "018f0000-0000-7000-8000-000000000001";

let cancelled = false;

/** Does whatever the test asks of `ctx`, one call at a time */
export const probeTool = (ctx: ModuleCtx) =>
  defineTool({
    name: `${ctx.slug}.ctx`,
    label: { ru: `${ctx.slug}.ctx`, en: `${ctx.slug}.ctx` },
    description: "Runs one ctx call and returns its result",
    kind: "read",
    input: z.object({ op: z.string(), args: z.record(z.string(), z.json()).default({}) }),
    run: async ({ input, ctx: run }) => {
      const a = input.args;
      const text = (key: string): string => String(a[key]);
      switch (input.op) {
        case "scheduler.at":
          return ctx.scheduler.at({
            userId: OWNER,
            key: text("key"),
            at: text("at"),
            timeZone: "Europe/Moscow",
            title: "Probe",
          });
        case "refuse":
          throw new ModuleError(text("code"), { n: 1 }, "said by the module");
        case "kv.set":
          return ctx.kv.set(OWNER, text("key"), a["value"] ?? null);
        case "kv.get":
          return ctx.kv.get(OWNER, text("key"));
        case "config.all":
          return ctx.config.all();
        case "secrets.get":
          return ctx.secrets.get(text("name"));
        case "notify.send":
          return ctx.notify.send({ userId: OWNER, title: text("title") });
        case "events.define":
          return ctx.events
            .define(text("type"), { version: 2, payload: z.object({ n: z.number() }) })
            .emit({ n: 2 }, { userId: OWNER });
        case "events.emit":
          return ctx.events.emit(text("type"), { n: 1 }, { userId: OWNER });
        case "memory.read":
          return ctx.memory.read(OWNER);
        case "memory.append":
          return ctx.memory.append(OWNER, text("text"));
        case "memory.sharedRead":
          return ctx.memory.shared.read(OWNER, text("path"));
        case "modules.call":
          return ctx.modules.call(text("moduleId"), text("fn"), a["args"], { userId: OWNER });
        case "log":
          ctx.logger.warn(text("message"));
          // the call to the core is not awaited by the logger
          return Bun.sleep(200);
        case "audit.note":
          return ctx.audit.note(OWNER, text("action"), { source: "probe" });
        case "ai.complete":
          return ctx.ai.complete({ userId: OWNER, role: "fast", prompt: "Acme" });
        case "hang":
          return new Promise((resolve) => {
            run.signal.addEventListener("abort", () => {
              cancelled = true;
              resolve(null);
            });
          });
        case "cancelled":
          return cancelled;
        default:
          throw new Error(`unknown op ${input.op}`);
      }
    },
  });

/** A module that registers one of each contribution next to the probe tool */
export default defineBackend({
  activate(ctx) {
    ctx.tools.register([probeTool(ctx)]);

    ctx.views.register([
      defineView({
        id: "probe.card",
        params: z.object({ n: z.number().default(2) }),
        widget: { kind: "card" },
        load: async ({ params }) => ({ n: params.n }),
        render: (data, t) => ({ type: "card", title: t("card.title", { n: data.n }) }),
      }),
    ]);

    ctx.automations.register(
      defineAutomation({
        key: "probe-tick",
        title: { ru: "Проверка", en: "Probe" },
        trigger: { cron: "30 8 * * *" },
        params: z.object({ label: z.string().default("tick") }),
        run: async ({ params, ctx: run }) => {
          await ctx.kv.set(run.userId, "automation", { label: params.label, trigger: run.trigger });
        },
      }),
    );

    ctx.search.register({
      id: "things",
      title: "Things",
      search: async ({ query }) => [{ id: "t1", title: `Thing ${query}`, path: "/m/probe/t1" }],
    });

    ctx.knowledge.register({
      id: "filed",
      records: async ({ tag, words }) => ({
        records: [{ id: "r1", title: `Filed ${tag}`, text: words.join(" ") }],
        total: 1,
      }),
    });

    ctx.brief.register(async ({ userId, edition }) => [
      {
        title: "Probe",
        lines: [`${edition}, evening brief on: ${await ctx.brief.scheduled(userId, "evening")}`],
        actions: [{ label: "Open", navigate: "/m/probe" }],
      },
    ]);

    ctx.calendar.registerLayer({
      id: "due",
      title: "Due",
      load: async () => [
        { id: "d1", title: "Pay rent", start: "2030-01-02", end: "2030-01-02", allDay: true },
      ],
    });

    ctx.events.on("acme.src/src.ping", async (event) => {
      const payload: JsonObject = { type: event.type, source: event.source };
      await ctx.kv.set(event.userId, "last-event", payload satisfies JsonValue);
    });

    ctx.exports.register({
      double: (args) => {
        const n = z.object({ n: z.number() }).parse(args).n;
        return n * 2;
      },
    });
  },
});
