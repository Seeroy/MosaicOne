/** The same error of the same tool this many times in a row ends the run */
export const SAME_ERROR_LIMIT = 3;

interface ToolFailure {
  /** the name of the tool, or the line the owner reads about the call */
  tool: string;
  message: string;
}

export interface ErrorStreak {
  failed(failure: ToolFailure & { name: string }): void;
  worked(): void;
  /** set once one error has come back too many times in a row */
  stuck(): ToolFailure | null;
}

export function errorStreak(): ErrorStreak {
  let key = "";
  let count = 0;
  let stuck: ToolFailure | null = null;
  return {
    failed({ name, tool, message }) {
      const next = JSON.stringify([name, message]);
      count = next === key ? count + 1 : 1;
      key = next;
      if (count >= SAME_ERROR_LIMIT) stuck = { tool, message };
    },
    worked() {
      key = "";
      count = 0;
    },
    stuck: () => stuck,
  };
}
