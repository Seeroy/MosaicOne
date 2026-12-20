import { type EntityRef, type ExportHandler, refType, addDays, utcToLocal } from "@mosaic/sdk";
import { AboutArgs, ByIdsArgs, CopyArgs } from "./schemas.ts";
import type { Reminders } from "./service.ts";

type Note = (userId: string, action: string, details: Record<string, string>) => Promise<void>;

/** A module manages the reminders about its own things only: the ones about another's do not exist for it */
const mustOwn = (ref: EntityRef, caller: string): void => {
  if (ref.module !== caller) throw new Error(`${caller} does not own ${ref.module}`);
};

/** a repeating reminder is never closed */
export function aboutExports(reminders: Reminders, note: Note): Record<string, ExportHandler> {
  const about = async (userId: string, ref: EntityRef) =>
    (await reminders.listAll(userId)).filter(
      (item) =>
        item.ref?.module === ref.module && item.ref.entity === ref.entity && item.ref.id === ref.id,
    );

  const each = async (
    userId: string,
    caller: string,
    action: string,
    ref: EntityRef,
    ids: readonly string[],
    work: (id: string) => Promise<unknown>,
  ): Promise<{ ids: string[] }> => {
    for (const id of ids) {
      await work(id);
      await note(userId, action, {
        id,
        caller,
        ref: `${refType(ref.module, ref.entity)} ${ref.id}`,
      });
    }
    return { ids: [...ids] };
  };

  return {
    listAbout: async (args, { userId, caller }) => {
      const { ref } = AboutArgs.parse(args);
      mustOwn(ref, caller);
      return {
        reminders: (await about(userId, ref)).map(({ id, text, at, repeats, past, done }) => ({
          id,
          text,
          at,
          repeats,
          past,
          done,
        })),
      };
    },
    closeAbout: async (args, { userId, caller }) => {
      const { ref } = AboutArgs.parse(args);
      mustOwn(ref, caller);
      const open = (await about(userId, ref)).filter((item) => !item.done && !item.repeats);
      return each(
        userId,
        caller,
        "completed",
        ref,
        open.map((item) => item.id),
        (id) => reminders.done(userId, id),
      );
    },
    reopenAbout: async (args, { userId, caller }) => {
      const { ref, ids } = ByIdsArgs.parse(args);
      mustOwn(ref, caller);
      const closed = (await about(userId, ref)).filter(
        (item) => item.done && ids.includes(item.id),
      );
      return each(
        userId,
        caller,
        "reopened",
        ref,
        closed.map((item) => item.id),
        (id) => reminders.reopen(userId, id),
      );
    },
    copyAbout: async (args, { userId, caller }) => {
      const { ref, to, days } = CopyArgs.parse(args);
      mustOwn(ref, caller);
      mustOwn(to, caller);
      const there = await about(userId, to);
      const made: string[] = [];
      // done or not, a one-off about the thing is what the owner wants to hear about it the next time too
      for (const item of (await about(userId, ref)).filter((one) => !one.repeats)) {
        const at = `${addDays(item.at.slice(0, 10), days)}${item.at.slice(10)}`;
        if (at <= utcToLocal(new Date(), item.timeZone)) continue;
        if (there.some((one) => !one.done && one.at === at && one.text === item.text)) continue;
        const { row } = await reminders.make(userId, {
          text: item.text,
          at,
          timeZone: item.timeZone,
          ref: to,
          automatic: item.automatic,
        });
        made.push(row.id);
        await note(userId, "created", {
          id: row.id,
          caller,
          ref: `${refType(to.module, to.entity)} ${to.id}`,
        });
      }
      return { ids: made };
    },
    removeAbout: async (args, { userId, caller }) => {
      const { ref, ids } = ByIdsArgs.parse(args);
      mustOwn(ref, caller);
      const found = (await about(userId, ref)).filter((item) => ids.includes(item.id));
      return each(
        userId,
        caller,
        "deleted",
        ref,
        found.map((item) => item.id),
        (id) => reminders.drop(userId, id),
      );
    },
  };
}
