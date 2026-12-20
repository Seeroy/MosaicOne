"use client";

import { useCallback, useState } from "react";
import { toProblem } from "@/shared/api/problem";

export interface OverLimitPrompt {
  /** null when the price of the model is unknown */
  costRub: number | null;
  answer(approve: boolean): void;
}

/** `guard` repeats a refused request after consent and returns null if declined */
export function useOverLimit() {
  const [prompt, setPrompt] = useState<OverLimitPrompt | null>(null);
  const guard = useCallback(
    async <T>(request: (consent: { overLimit?: true }) => Promise<T>): Promise<T | null> => {
      try {
        return await request({});
      } catch (error: unknown) {
        const problem = toProblem(error);
        if (problem.code !== "AI_BUDGET_CONFIRM_REQUIRED") throw error;
        const cost = problem.params?.["costRub"];
        const approved = await new Promise<boolean>((resolve) => {
          setPrompt({
            costRub: typeof cost === "number" ? cost : null,
            answer: (approve) => {
              setPrompt(null);
              resolve(approve);
            },
          });
        });
        return approved ? request({ overLimit: true }) : null;
      }
    },
    [],
  );
  return { prompt, guard };
}
