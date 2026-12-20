import type { ModuleCtx } from "@mosaic/sdk";
import { z } from "zod";
import type { CtxEnv } from "./env.ts";

const ScheduleStates = z.record(
  z.string(),
  z.object({ fireAt: z.string(), done: z.boolean(), lastFiredAt: z.string().nullable() }),
);

type CoreCalls =
  | "scheduler"
  | "kv"
  | "config"
  | "secrets"
  | "memory"
  | "notify"
  | "modules"
  | "audit";

/** The parts of `ctx` that are nothing but a call to the core with its answer checked */
export function coreCalls(call: CtxEnv["call"]): Pick<ModuleCtx, CoreCalls> {
  return {
    // checked by the core at the call, so a module that never schedules needs no permission
    scheduler: {
      async run(request) {
        await call("scheduler.run", request);
      },
      async cancelRun(request) {
        return z.boolean().parse(await call("scheduler.cancelRun", request));
      },
      async at(request) {
        return z.string().parse(await call("scheduler.at", request));
      },
      async cancel(userId, key) {
        return z.boolean().parse(await call("scheduler.cancel", { userId, key }));
      },
      async status(userId, keys) {
        return ScheduleStates.parse(await call("scheduler.status", { userId, keys }));
      },
      async occurrences(request) {
        return z.array(z.string()).parse(await call("scheduler.occurrences", request));
      },
    },
    kv: {
      async get(userId, key) {
        return z.json().parse(await call("kv.get", { userId, key }));
      },
      async set(userId, key, value) {
        await call("kv.set", { userId, key, value });
      },
      async delete(userId, key) {
        return z.boolean().parse(await call("kv.delete", { userId, key }));
      },
      async list(userId, prefix) {
        return z.array(z.string()).parse(await call("kv.list", { userId, prefix: prefix ?? "" }));
      },
    },
    config: {
      async get(key) {
        return z.json().parse(await call("config.get", { key }));
      },
      async all() {
        return z.record(z.string(), z.json()).parse(await call("config.all", {}));
      },
    },
    secrets: {
      async get(name) {
        return z
          .string()
          .nullable()
          .parse(await call("secrets.get", { name }));
      },
    },
    memory: {
      async read(userId, name) {
        return z
          .string()
          .nullable()
          .parse(await call("memory.read", { userId, name }));
      },
      async write(userId, content, name) {
        await call("memory.write", { userId, content, name });
      },
      async append(userId, text, name) {
        await call("memory.append", { userId, text, name });
      },
      shared: {
        async read(userId, path) {
          return z
            .string()
            .nullable()
            .parse(await call("memory.sharedRead", { userId, path }));
        },
        async write(userId, path, content) {
          await call("memory.sharedWrite", { userId, path, content });
        },
      },
    },
    notify: {
      async send(request) {
        await call("notify.send", request);
      },
      async hold(userId, until) {
        await call("notify.hold", { userId, until });
      },
    },
    modules: {
      call: (moduleId, fn, args, callOptions) =>
        call("modules.call", { userId: callOptions.userId, moduleId, fn, args }),
      async link(ref) {
        return z
          .string()
          .nullable()
          .parse(await call("modules.link", ref));
      },
    },
    audit: {
      async note(userId, action, details) {
        await call("audit.note", { userId, action, details });
      },
    },
  };
}
