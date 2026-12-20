import { clipLine, ModuleError } from "@mosaic/sdk";
import type { TaskRow } from "./task-row.ts";

/** "2/5" */
export const progressOf = (task: TaskRow): string =>
  `${task.checklist.done}/${task.checklist.total}`;

/** A task as tools and exports hand it over: what a reader needs, without the module's bookkeeping */
export const summary = (task: TaskRow) => ({
  id: task.id,
  title: task.title,
  dueOn: task.dueOn,
  priority: task.priority,
  estimateMinutes: task.estimateMinutes,
  list: task.listName,
  repeat: task.repeat,
  ...(task.checklist.total > 0 && { checklist: progressOf(task) }),
  done: task.done,
});

export const short = (text: string, length = 80): string => clipLine(text, length);

export class TaskNotFound extends ModuleError {
  constructor() {
    super("TASK_NOT_FOUND", {}, "Task not found: look it up with tasks.search");
  }
}

/** fails the same way as the call when there is no such task */
export async function titleOf(
  store: { get(userId: string, id: string): Promise<TaskRow | null> },
  userId: string,
  id: string,
): Promise<string> {
  const task = await store.get(userId, id);
  if (!task) throw new TaskNotFound();
  return task.title;
}
