"use client";

import { ErrorNotice } from "@mosaic/ui/components/error-notice";
import { useTranslations } from "next-intl";
import type { Problem } from "@/shared/api/problem";
import { useErrorMessage } from "./useErrorMessage";

/** Unknown codes fall back to INTERNAL, never raw text */
export function ProblemNotice({
  problem,
  actionLabel,
  onAction,
  className,
}: {
  problem: Problem;
  actionLabel?: string;
  onAction?: () => void;
  className?: string;
}) {
  const common = useTranslations("common");
  const message = useErrorMessage(problem);
  return (
    <ErrorNotice
      title={message.title}
      explanation={message.explanation}
      hint={message.hint}
      {...(actionLabel !== undefined &&
        onAction !== undefined && { action: actionLabel, onAction })}
      details={{
        label: common("details"),
        code: problem.code,
        detail: problem.detail,
        requestId: problem.requestId,
        requestIdLabel: common("requestId"),
      }}
      {...(className !== undefined && { className })}
    />
  );
}
