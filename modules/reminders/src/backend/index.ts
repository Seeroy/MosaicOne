import { defineBackend, type ExportHandler, refType } from "@mosaic/sdk";
import { reminderAsks } from "./asks.ts";
import { remindersLayer } from "./calendar-layer.ts";
import { aboutExports } from "./about.ts";
import { remindersBrief } from "./brief.ts";
import { remindersExport } from "./data-export.ts";
import { linkableReminders } from "./linkable.ts";
import { createRemindersStore, type RemindersDb, type RemindersStore } from "./reminders-store.ts";
import { reminderRoutes } from "./routes.ts";
import { CreateForArgs, toRule } from "./schemas.ts";
import { createReminders, type Reminders } from "./service.ts";
import { reminderTools } from "./tools.ts";
import { reminderViews } from "./views.ts";

export default defineBackend({
  activate(ctx) {
    const store = createRemindersStore(ctx.db<RemindersDb>());
    const reminders = createReminders(ctx, store);

    ctx.tools.register(reminderTools(reminders, store));
    ctx.views.register(reminderViews(reminders));
    ctx.links.register(linkableReminders(reminders, store));
    ctx.exports.register({
      createFor: createFor(reminders, store, (userId, details) =>
        ctx.audit.note(userId, "created", details),
      ),
      ...aboutExports(reminders, (userId, action, details) =>
        ctx.audit.note(userId, action, details),
      ),
    });
    ctx.calendar.registerLayer(remindersLayer(ctx, store, reminders));
    ctx.export.register(remindersExport(ctx, store));

    ctx.brief.register(remindersBrief(reminders));
    ctx.asks.register(reminderAsks);
    // what has fired and was not marked done waits for the owner
    ctx.counter.register(
      async ({ userId }) =>
        (await reminders.listAll(userId)).filter((item) => item.past && !item.done).length,
    );
    ctx.http.routes(reminderRoutes(reminders));
  },
});

/** asking again for the same thing, words, time and repeat returns the open reminder */
function createFor(
  reminders: Reminders,
  store: RemindersStore,
  note: (userId: string, details: Record<string, string>) => Promise<void>,
): ExportHandler {
  return async (args, { userId, caller, timeZone }) => {
    const { ref, title, at, repeat, automatic } = CreateForArgs.parse(args);
    const existing = await store.findAbout(userId, {
      ref,
      text: title,
      at,
      rrule: repeat ? toRule(repeat) : null,
    });
    if (existing !== null) return { id: existing };
    const made = { text: title, at, repeat, timeZone, ref, automatic };
    const { row } = await reminders.make(userId, made);
    await note(userId, { id: row.id, caller, ref: `${refType(ref.module, ref.entity)} ${ref.id}` });
    return { id: row.id };
  };
}
