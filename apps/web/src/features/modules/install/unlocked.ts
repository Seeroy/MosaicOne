import { type Problem, toProblem } from "@/shared/api/problem";
import type { RunDeps } from "./run-deps.ts";

export type Attempt<T> = { ok: true; value: T } | { ok: false; problem: Problem; gaveUp: boolean };

export async function unlocked<T>(deps: RunDeps, request: () => Promise<T>): Promise<Attempt<T>> {
  for (;;) {
    try {
      return { ok: true, value: await request() };
    } catch (error: unknown) {
      const problem = toProblem(error);
      if (problem.code !== "STEP_UP_REQUIRED") return { ok: false, problem, gaveUp: false };
      if (!(await deps.unlock(problem))) return { ok: false, problem, gaveUp: true };
    }
  }
}
