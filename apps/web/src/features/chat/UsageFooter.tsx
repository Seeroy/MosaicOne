"use client";

import { useFormatter, useTranslations } from "next-intl";
import type { UsageView } from "./chat-state.ts";

export function UsageFooter({ usage }: { usage: UsageView }) {
  const t = useTranslations("chat");
  const format = useFormatter();
  // roubles first, dollars when no rate is known, otherwise "unknown" and never zero
  const cost =
    usage.costRub !== null
      ? format.number(usage.costRub, {
          style: "currency",
          currency: "RUB",
          maximumFractionDigits: usage.costRub >= 1 ? 2 : 4,
        })
      : usage.costUsd !== null
        ? `$${usage.costUsd >= 0.01 ? usage.costUsd.toFixed(3) : usage.costUsd.toFixed(5)}`
        : t("costUnknown");
  return (
    <p className="text-meta font-mono text-xs tabular-nums">
      {t("usage", {
        input: format.number(usage.promptTokens),
        output: format.number(usage.completionTokens),
      })}{" "}
      · {cost}
    </p>
  );
}
