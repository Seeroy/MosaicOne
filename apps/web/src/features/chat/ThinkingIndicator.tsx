"use client";

import { Sparkle } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

// the timer shows only on long pauses, so waiting does not look like a hang
const SHOW_AFTER_SECONDS = 3;

export function ThinkingIndicator({ reasoning }: { reasoning: boolean }) {
  const t = useTranslations("chat");
  const [seconds, setSeconds] = useState(0);

  useEffect(() => {
    const started = Date.now();
    const timer = setInterval(() => setSeconds(Math.floor((Date.now() - started) / 1000)), 1000);
    return () => clearInterval(timer);
  }, []);

  return (
    <p className="flex items-center gap-2 text-sm" role="status">
      <Sparkle
        weight="duotone"
        className="thinking-spark text-accent-text size-4"
        aria-hidden="true"
      />
      <span className="thinking-shimmer font-medium">
        {reasoning ? t("reasoning") : t("thinking")}
      </span>
      {seconds >= SHOW_AFTER_SECONDS && (
        <span className="text-meta font-mono text-xs tabular-nums" aria-hidden="true">
          {t("thinkingFor", { seconds })}
        </span>
      )}
    </p>
  );
}
