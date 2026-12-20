import type { TaskCard } from "./tasks-api.ts";
import type { TaskPatch } from "./useTasks.ts";

const MAX_MINUTES = 1440;
const MAX_STEPS = 50;

/** `steps` only for a task that does not exist yet */
export interface Draft {
  title: string;
  notes: string;
  dueOn: string | null;
  priority: number;
  estimate: string;
  listId: string | null;
  repeat: string | null;
  steps: string;
}

export const blankDraft = (dueOn: string | null): Draft => ({
  title: "",
  notes: "",
  dueOn,
  priority: 0,
  estimate: "",
  listId: null,
  repeat: null,
  steps: "",
});

export const draftOf = (task: TaskCard): Draft => ({
  title: task.title,
  notes: task.notes,
  dueOn: task.dueOn,
  priority: task.priority,
  estimate: task.estimateMinutes?.toString() ?? "",
  listId: task.listId,
  repeat: task.repeat,
  steps: "",
});

/** Minutes, null when the field is empty, undefined when what is written there is not an estimate */
export function estimateOf(text: string): number | null | undefined {
  if (text.trim() === "") return null;
  const minutes = Number(text);
  return Number.isInteger(minutes) && minutes >= 1 && minutes <= MAX_MINUTES ? minutes : undefined;
}

/** One step a line, empty lines left out */
export const stepsOf = (text: string): string[] =>
  text
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line !== "")
    .slice(0, MAX_STEPS);

/** Only the fields that differ, so saving a title does not rewrite the rule of repetition */
export function changesOf(base: Draft, next: Draft): TaskPatch {
  const estimate = estimateOf(next.estimate);
  return {
    ...(next.title !== base.title && { title: next.title.trim() }),
    ...(next.notes !== base.notes && { notes: next.notes }),
    ...(next.dueOn !== base.dueOn && { dueOn: next.dueOn }),
    ...(next.priority !== base.priority && { priority: next.priority }),
    ...(next.estimate !== base.estimate && { estimateMinutes: estimate ?? null }),
    ...(next.listId !== base.listId && { listId: next.listId }),
    ...(next.repeat !== base.repeat && { repeat: next.repeat }),
  };
}
