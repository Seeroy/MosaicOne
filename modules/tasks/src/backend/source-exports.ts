import { type EntityRef, type ExportHandler, refType, todayIn } from "@mosaic/sdk";
import { minutesOf, workedMs } from "./focus.ts";
import { CreateForArgs, ListForArgs, RemoveForArgs, UpdateForArgs } from "./source-schemas.ts";
import type { SourcedStore } from "./sourced-store.ts";
import type { TaskRow } from "./task-row.ts";
import type { TasksStore } from "./tasks-store.ts";

type Note = (userId: string, action: string, details: Record<string, string>) => Promise<void>;

export interface SourceParts {
  /** writes through it are the caller's own, so they are not announced back to it */
  store: TasksStore;
  sourced: SourcedStore;
  note: Note;
  now?: () => Date;
}

/** A module keeps tasks about its own records only: the ones about another's do not exist for it */
const mustOwn = (ref: EntityRef, caller: string): { type: string; id: string } => {
  if (ref.module !== caller) throw new Error(`${caller} does not own ${ref.module}`);
  return { type: refType(ref.module, ref.entity), id: ref.id };
};

/** `createFor`, `listFor`, `updateFor` and `removeFor`: a task that follows a record of another module */
export function sourceExports({
  store,
  sourced,
  note,
  now = () => new Date(),
}: SourceParts): Record<string, ExportHandler> {
  const focusMinutes = async (userId: string, tasks: readonly TaskRow[]) => {
    const spans = await sourced.focusSpans(
      userId,
      tasks.map((task) => task.id),
    );
    const worked = new Map<string, number>();
    for (const span of spans) {
      if (span.task_id === null) continue;
      const ms = workedMs(
        {
          plannedMinutes: span.planned_minutes,
          startedAt: span.started_at,
          pausedAt: span.paused_at,
          pausedMs: span.paused_ms,
          endedAt: span.ended_at,
        },
        now(),
      );
      worked.set(span.task_id, (worked.get(span.task_id) ?? 0) + ms);
    }
    return (id: string): number => minutesOf(worked.get(id) ?? 0);
  };

  return {
    createFor: async (args, { userId, caller }) => {
      const { ref, list, label, ...task } = CreateForArgs.parse(args);
      const source = { ...mustOwn(ref, caller), label };
      const existing = await sourced.find(userId, source);
      if (existing) return { id: existing.id, created: false };
      const listId = list === undefined ? null : await store.listIdByName(userId, list);
      const made = await sourced.ensure(userId, { ...task, listId, source });
      if (made.created) await note(userId, "created", { id: made.id, caller, ref: source.type });
      return made;
    },

    listFor: async (args, { userId, caller, timeZone, locale }) => {
      const { refs } = ListForArgs.parse(args ?? {});
      const wanted = refs?.map((ref) => mustOwn(ref, caller));
      const tasks = (await sourced.ofModule(userId, caller)).filter(
        (task) =>
          !wanted ||
          wanted.some((ref) => ref.type === task.source?.type && ref.id === task.source.id),
      );
      const minutes = await focusMinutes(userId, tasks);
      return {
        // a caller that follows from an event learns nothing of the owner's day otherwise
        owner: { timeZone, locale },
        tasks: tasks.flatMap((task) =>
          task.source === null
            ? []
            : [
                {
                  id: task.id,
                  ref: {
                    module: caller,
                    entity: task.source.type.slice(caller.length + 1),
                    id: task.source.id,
                  },
                  title: task.title,
                  dueOn: task.dueOn,
                  done: task.done,
                  focusMinutes: minutes(task.id),
                },
              ],
        ),
      };
    },

    updateFor: async (args, { userId, caller, timeZone }) => {
      const { ref, title, dueOn, done } = UpdateForArgs.parse(args);
      let task = await sourced.find(userId, mustOwn(ref, caller));
      if (!task) return { found: false };
      const { id } = task;
      if (title !== undefined || dueOn !== undefined)
        task = await store.update(userId, id, { title, dueOn });
      if (done !== undefined && task && task.done !== done)
        await store.setDone(userId, id, done, todayIn(timeZone, now()));
      await note(userId, "updated", { id, caller, ref: refType(ref.module, ref.entity) });
      return { found: true };
    },

    removeFor: async (args, { userId, caller }) => {
      const { ref } = RemoveForArgs.parse(args);
      const task = await sourced.find(userId, mustOwn(ref, caller));
      if (!task || !(await store.remove(userId, task.id))) return { removed: false };
      await note(userId, "deleted", { id: task.id, caller, ref: refType(ref.module, ref.entity) });
      return { removed: true };
    },
  };
}
