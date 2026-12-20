import type { ModuleCtx } from "@mosaic/sdk";
import type { Kysely } from "kysely";
import type { ModuleRuntime } from "./module-runtime.ts";
import { type Registrations, registeredOf } from "./registrations.ts";

type EntityRunners = "evaluateEntity" | "commitEntity" | "checkEntity";

export function entityRunners(
  registered: Registrations,
  kysely: Kysely<unknown>,
  ctx: ModuleCtx,
): Pick<ModuleRuntime, EntityRunners> {
  return {
    async evaluateEntity(name, payload, context) {
      const entity = registeredOf(registered.entities, "entity", name);
      const found = entity.evaluate ? await entity.evaluate(context, payload) : {};
      return { duplicateOf: found.duplicateOf ?? null, note: found.note ?? null };
    },
    async commitEntity(name, payload, context) {
      const entity = registeredOf(registered.entities, "entity", name);
      const committed = await kysely
        .transaction()
        .execute((tx) => entity.commit(context, payload, tx));
      const type = committed.updated ? entity.events?.updated : entity.events?.created;
      // after the commit, so a rolled back change is never announced
      if (type) {
        await ctx.events.emit(type, { id: committed.id, entity: name }, { userId: context.userId });
      }
      return { id: committed.id, updated: committed.updated === true };
    },
    async checkEntity(name, payload) {
      const parsed = registeredOf(registered.entities, "entity", name).schema.safeParse(payload);
      return {
        errors: parsed.success
          ? []
          : parsed.error.issues.map((issue) => ({
              path: issue.path.map(String).join("."),
              message: issue.message,
            })),
      };
    },
  };
}
