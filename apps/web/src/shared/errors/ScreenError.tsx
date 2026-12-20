"use client";

import { useTranslations } from "next-intl";
import { ProblemNotice } from "./ProblemNotice";

/** Replaces the English error page of Next */
export function ScreenError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  const t = useTranslations("common");
  return (
    <div className="grid h-full min-h-60 place-items-center px-5 py-8">
      <ProblemNotice
        problem={{ code: "INTERNAL", requestId: error.digest }}
        actionLabel={t("retry")}
        onAction={retry}
        className="bg-surface-solid w-full max-w-md"
      />
    </div>
  );
}
