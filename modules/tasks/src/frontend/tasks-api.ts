import { addDays } from "@mosaic/sdk/frontend";
import { z } from "zod";
import type { DueBucket } from "../due-buckets.ts";

export const TaskSchema = z.object({
  id: z.uuid(),
  listId: z.uuid().nullable(),
  listName: z.string().nullable(),
  title: z.string(),
  notes: z.string(),
  dueOn: z.string().nullable(),
  priority: z.number(),
  estimateMinutes: z.number().nullable(),
  repeat: z.string().nullable(),
  /** the rule in the owner's words */
  repeatText: z.string().nullable(),
  done: z.boolean(),
  checklist: z.object({ done: z.number(), total: z.number() }),
});

const ItemSchema = z.object({ id: z.uuid(), title: z.string(), done: z.boolean() });

export const ItemsSchema = z.object({ items: z.array(ItemSchema) });

const ReminderSchema = z.object({
  id: z.uuid(),
  at: z.string(),
  past: z.boolean(),
  done: z.boolean(),
});

export const MadeSchema = z.object({ id: z.uuid() });

/** One task as its card shows it; `reminders` is null while there is no module to keep them */
export const TaskCardSchema = TaskSchema.extend({
  items: z.array(ItemSchema),
  reminders: z.array(ReminderSchema).nullable(),
  /** the way back to the record of another module the task is kept for */
  source: z.object({ label: z.string(), path: z.string() }).nullable(),
});

export type TaskReminder = z.output<typeof ReminderSchema>;
export type Item = z.output<typeof ItemSchema>;
export type TaskCard = z.output<typeof TaskCardSchema>;

const ListInfoSchema = z.object({ id: z.uuid(), name: z.string(), open: z.number() });

export const TaskListResponseSchema = z.object({
  tasks: z.array(TaskSchema),
  counts: z.object({ today: z.number(), upcoming: z.number(), open: z.number() }),
  lists: z.array(ListInfoSchema),
});

export const DeletedSchema = z.object({ deleted: z.boolean() });

export type Task = z.output<typeof TaskSchema>;
export type ListInfo = z.output<typeof ListInfoSchema>;
export type TaskView = "today" | "open" | "done";

/** The owner's calendar day as the browser sees it, which follows them on a trip */
export const localToday = (): string => new Date().toLocaleDateString("en-CA");

/** The day a task gets when it is dropped into a column; nobody moves a task into the past */
export function dayOfBucket(bucket: DueBucket, today: string): string | null | undefined {
  switch (bucket) {
    case "today":
      return today;
    case "week":
      return addDays(today, 1);
    case "later":
      return addDays(today, 14);
    case "none":
      return null;
    case "overdue":
      return undefined;
    default:
      return bucket satisfies never;
  }
}
