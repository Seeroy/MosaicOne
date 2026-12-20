import {
  type CalendarLayer,
  type CalendarLayerChange,
  utcToLocal,
  zonedToUtc,
  todayIn,
} from "@mosaic/sdk";
import type { Kysely } from "kysely";
import { focusWords } from "./focus-words.ts";
import { planStore } from "./plan-store.ts";
import type { TasksDb } from "./tasks-db.ts";
import type { TasksStore } from "./tasks-store.ts";

/** The first and the last calendar day the period `[from, to)` touches in the owner's zone */
function daysOfRange(from: string, to: string, timeZone: string): [string, string] {
  const first = utcToLocal(new Date(from), timeZone).slice(0, 10);
  const last = utcToLocal(new Date(Date.parse(to) - 1), timeZone).slice(0, 10);
  return [first, last];
}

/** The blocks of the day plan: dragged and stretched like events, ticked like tasks */
export function planLayer(store: TasksStore, db: Kysely<TasksDb>): CalendarLayer {
  const place = async (change: CalendarLayerChange): Promise<void> => {
    if (change.allDay) throw new Error("A block of the plan has a time of the day");
    const start = zonedToUtc(change.start, change.timeZone);
    const end = zonedToUtc(change.end, change.timeZone);
    const minutes = Math.round((end.getTime() - start.getTime()) / 60_000);
    if (minutes > 0) await planStore.setBlock(db, change.userId, change.itemId, { start, minutes });
  };
  return {
    id: "plan",
    title: { ru: "План дня", en: "Day plan" },
    load: async ({ userId, from, to, timeZone, locale }) => {
      const tasks = await store.plannedBetween(userId, new Date(from), new Date(to));
      return tasks.flatMap((task) => {
        if (task.plannedStart === null || task.plannedMinutes === null) return [];
        const end = new Date(task.plannedStart.getTime() + task.plannedMinutes * 60_000);
        return [
          {
            id: task.id,
            title: task.title,
            start: utcToLocal(task.plannedStart, timeZone),
            end: utcToLocal(end, timeZone),
            allDay: false,
            done: task.done,
            ref: { type: "task", id: task.id },
            ...(!task.done && {
              actions: [
                {
                  label: focusWords(locale).focus,
                  tool: "tasks.focus_start",
                  input: { taskId: task.id, minutes: Math.min(240, task.plannedMinutes) },
                },
              ],
            }),
          },
        ];
      });
    },
    move: place,
    resize: place,
    complete: async ({ userId, itemId, done, timeZone }) => {
      await store.setDone(userId, itemId, done, todayIn(timeZone));
    },
  };
}

/** Tasks on their due days: dragging one moves the day, ticking it completes it */
export function dueLayer(store: TasksStore): CalendarLayer {
  return {
    id: "due",
    title: { ru: "Задачи со сроком", en: "Tasks by due day" },
    load: async ({ userId, from, to, timeZone }) => {
      const [first, last] = daysOfRange(from, to, timeZone);
      const tasks = await store.dueBetween(userId, first, last);
      return tasks.flatMap((task) =>
        task.dueOn === null
          ? []
          : [
              {
                id: task.id,
                title: task.title,
                start: task.dueOn,
                end: task.dueOn,
                allDay: true,
                done: task.done,
                ref: { type: "task", id: task.id },
              },
            ],
      );
    },
    move: async ({ userId, itemId, start }) => {
      await store.reschedule(userId, itemId, start.slice(0, 10));
    },
    complete: async ({ userId, itemId, done, timeZone }) => {
      await store.setDone(userId, itemId, done, todayIn(timeZone));
    },
  };
}
