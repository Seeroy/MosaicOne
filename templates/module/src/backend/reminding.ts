import type { EntityRef, ModuleCtx } from "@mosaic/sdk";
import { z } from "zod";

const REMINDERS = "mosaic.reminders";
const MODULE_ID = "acme.template";

const refOf = (id: string): EntityRef => ({ module: MODULE_ID, entity: "item", id });

const Made = z.object({ id: z.uuid() });
const Listed = z.object({ reminders: z.array(z.object({ id: z.uuid(), at: z.string() })) });

/** `reminders` is optional: without it these calls fail and the rest keeps working */
export function createReminding(ctx: ModuleCtx) {
  const call = (userId: string, fn: string, args: Record<string, unknown>) =>
    ctx.modules.call(REMINDERS, fn, args, { userId });

  return {
    add: async (userId: string, item: { id: string; title: string }, at: string) =>
      Made.parse(
        await call(userId, "createFor", {
          ref: refOf(item.id),
          title: item.title,
          at,
          // the owner asked for it, so it belongs to their own list
          automatic: false,
        }),
      ).id,
    /** takes back the reminder about the thing at that time */
    remove: async (userId: string, itemId: string, at: string): Promise<number> => {
      const ref = refOf(itemId);
      const { reminders } = Listed.parse(await call(userId, "listAbout", { ref }));
      const ids = reminders.filter((reminder) => reminder.at === at).map((reminder) => reminder.id);
      if (ids.length > 0) await call(userId, "removeAbout", { ref, ids });
      return ids.length;
    },
  };
}

export type Reminding = ReturnType<typeof createReminding>;
