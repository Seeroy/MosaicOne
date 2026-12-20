"use client";

import { ArrowClockwise } from "@phosphor-icons/react";
import { Button } from "@mosaic/ui/components/ui/button";
import { useTranslations } from "next-intl";
import type { RetryView } from "./events.ts";
import { useCountdown } from "./useCountdown.ts";

const reasonOf = (code: string): "unavailable" | "timeout" | "rateLimit" => {
  if (code === "AI_TIMEOUT") return "timeout";
  return code === "AI_PROVIDER_RATE_LIMIT" ? "rateLimit" : "unavailable";
};

export function RetryNotice({ retry, onStop }: { retry: RetryView; onStop(): void }) {
  const t = useTranslations("chat.retry");
  const seconds = useCountdown(retry.retryAt, retry.waitMs);
  const words = {
    reason: t(reasonOf(retry.code)),
    attempt: retry.attempt,
    max: retry.maxAttempts,
  };

  return (
    <div className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-1 text-sm">
      <p className="flex items-center gap-2">
        <ArrowClockwise
          weight="bold"
          className="text-accent-text size-4 shrink-0 motion-safe:animate-pulse"
          aria-hidden="true"
        />
        {/* announced once per attempt, the ticking line is visual only */}
        <span className="sr-only" role="status">
          {t("announce", words)}
        </span>
        <span className="tabular-nums" aria-hidden="true">
          {t("line", { ...words, seconds })}
        </span>
      </p>
      <Button variant="outline" size="sm" onClick={onStop} className="pointer-coarse:h-10">
        {t("stop")}
      </Button>
    </div>
  );
}
