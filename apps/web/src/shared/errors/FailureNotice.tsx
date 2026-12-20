"use client";

import { toProblem } from "@/shared/api/problem";
import { ProblemNotice } from "./ProblemNotice";

/** A failed call in words; nothing while there is no error */
export function FailureNotice({ error }: { error: unknown }) {
  if (error === null || error === undefined) return null;
  return <ProblemNotice problem={toProblem(error)} />;
}
