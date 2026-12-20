export const MAX_GOALS = 5;

export type GoalState = "pinned" | "removed";

export interface GoalChoice {
  taskId: string;
  state: GoalState;
}

export interface GoalCandidate {
  id: string;
  priority: number;
  dueOn: string | null;
  createdAt: Date;
}

export interface Goal<Task> {
  task: Task;
  pinned: boolean;
}

/** done tasks rank like open ones, so ticking a goal does not reshuffle the list */
export function pickGoals<Task extends GoalCandidate>(
  pool: readonly Task[],
  choices: readonly GoalChoice[],
): Array<Goal<Task>> {
  const known = new Map(pool.map((task) => [task.id, task]));
  const pinned = choices.flatMap((choice) => {
    const task = choice.state === "pinned" ? known.get(choice.taskId) : undefined;
    return task ? [{ task, pinned: true }] : [];
  });
  const chosen = new Set(choices.map((choice) => choice.taskId));
  const rest = pool
    .filter((task) => !chosen.has(task.id))
    .toSorted(
      (a, b) =>
        b.priority - a.priority ||
        (a.dueOn ?? "9999").localeCompare(b.dueOn ?? "9999") ||
        a.createdAt.getTime() - b.createdAt.getTime() ||
        a.id.localeCompare(b.id),
    )
    .map((task) => ({ task, pinned: false }));
  return [...pinned, ...rest].slice(0, MAX_GOALS);
}
