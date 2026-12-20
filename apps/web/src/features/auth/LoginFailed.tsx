"use client";

import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { CardHeader, CardTitle, CardContent } from "@mosaic/ui/components/ui/card";
import { useTranslations } from "next-intl";
import type { LoginState } from "./login-state";

export function LoginFailed({
  state,
  onRetry,
}: {
  state: Extract<LoginState, { kind: "failed" }>;
  onRetry: () => void;
}) {
  const login = useTranslations("login");
  const common = useTranslations("common");
  return (
    <>
      <CardHeader>
        <CardTitle className="text-[24px]">{login("failedTitle")}</CardTitle>
      </CardHeader>
      <CardContent className="pt-5 pb-8">
        <ProblemNotice problem={state.problem} actionLabel={common("retry")} onAction={onRetry} />
      </CardContent>
    </>
  );
}
