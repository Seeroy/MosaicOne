"use client";

import type { Problem } from "../api/problem";
import { useErrorMessage } from "../errors/useErrorMessage";

/** What happened, why, and what to do about it; nothing is cut, an error stays until closed */
export function ToastProblemText({ problem }: { problem: Problem }) {
  const message = useErrorMessage(problem);
  return (
    <>
      <span className="block text-[15.5px] leading-snug font-medium">{message.title}</span>
      <span className="text-muted-foreground mt-0.5 block text-[13px] leading-snug">
        {message.explanation}
      </span>
      <span className="mt-1 block text-[13px] leading-snug">{message.hint}</span>
    </>
  );
}
