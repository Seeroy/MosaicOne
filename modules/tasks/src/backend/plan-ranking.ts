import type { TaskRow } from "./task-row.ts";

/** The tasks named in `first`, then the goals, then the rest; inside a group the earlier due day, then priority */
export const ranked = (
  tasks: readonly TaskRow[],
  first: readonly string[],
  goalIds: ReadonlySet<string> = new Set(),
): TaskRow[] => {
  const rank = (task: TaskRow): number => {
    const index = first.indexOf(task.id);
    if (index >= 0) return index;
    return goalIds.has(task.id) ? first.length : first.length + 1;
  };
  return tasks.toSorted(
    (a, b) =>
      rank(a) - rank(b) ||
      (a.dueOn ?? "9999").localeCompare(b.dueOn ?? "9999") ||
      b.priority - a.priority ||
      a.id.localeCompare(b.id),
  );
};
