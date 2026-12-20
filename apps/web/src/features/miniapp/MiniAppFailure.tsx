"use client";

import { toProblem } from "@/shared/api/problem";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { useTranslations } from "next-intl";

export function MiniAppFailure({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const common = useTranslations("common");
  return (
    <div className="flex flex-1 items-center p-4">
      <ProblemNotice problem={toProblem(error)} actionLabel={common("retry")} onAction={onRetry} />
    </div>
  );
}
