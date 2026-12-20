import { z } from "zod";
import { canSubscribe } from "../grants.ts";
import { PermissionDenied } from "../permission-denied.ts";
import { type Handler, method } from "./method.ts";
import { Json, JsonObjectSchema, UserId } from "./params.ts";

export const EVENT_HANDLERS = {
  "events.emit": method(
    z.object({
      userId: UserId,
      type: z.string(),
      payload: JsonObjectSchema,
      version: z.number().int().min(1).default(1),
    }),
    async ({ grants, services }, event) => {
      if (!grants.publishes.includes(event.type)) {
        throw new PermissionDenied(
          `${grants.slug} does not list ${event.type} in events.publishes`,
        );
      }
      await services.events.emit(grants.slug, event);
    },
  ),
  "events.subscribe": method(z.object({ type: z.string() }), ({ grants }, { type }) => {
    if (!canSubscribe(grants, type)) {
      throw new PermissionDenied(
        `${grants.slug} may not subscribe to ${type}: add it to permissions.events.subscribe`,
      );
    }
    return true;
  }),
  "modules.call": method(
    z.object({ userId: UserId, moduleId: z.string(), fn: z.string(), args: Json.optional() }),
    ({ grants, services }, { userId, moduleId, fn, args }) => {
      if (!(moduleId in grants.dependencies)) {
        throw new PermissionDenied(
          `${grants.slug} does not depend on ${moduleId}: add it to dependencies`,
        );
      }
      if (!grants.permissions.modules.call.includes(`${moduleId}/${fn}`)) {
        throw new PermissionDenied(
          `${grants.slug} has no permissions.modules.call for ${moduleId}/${fn}`,
        );
      }
      if (!services.modules)
        throw new PermissionDenied(`${grants.slug}: modules cannot be called here`);
      return services.modules.call({ caller: grants, moduleId, fn, args, userId });
    },
  ),
  "modules.link": method(
    z.object({ module: z.string().max(100), entity: z.string().max(60), id: z.string().max(200) }),
    ({ services }, ref) => services.modules?.link(ref) ?? null,
  ),
} satisfies Record<string, Handler>;
