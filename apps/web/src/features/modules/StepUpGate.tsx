"use client";

import { toProblem } from "@/shared/api/problem";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { StepUpForm } from "@/features/security/StepUpForm";

/** Shows the code field when a missing 2FA code caused the error */
export function StepUpGate({ error, onOpened }: { error: unknown; onOpened: () => void }) {
  const problem = toProblem(error);
  return (
    <div className="flex flex-col gap-3">
      <ProblemNotice problem={problem} />
      {problem.code === "STEP_UP_REQUIRED" && <StepUpForm onOpened={onOpened} />}
    </div>
  );
}
