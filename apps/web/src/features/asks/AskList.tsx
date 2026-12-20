"use client";

import type { Ask } from "@mosaic/api-client";
import { cn } from "@mosaic/ui/lib/utils";
import { useTranslations } from "next-intl";
import { AskCard } from "./AskCard";
import { useAsks } from "./useAsks";

export function AskList({
  only,
  limit,
  className,
}: {
  /** which kinds this place shows; all by default */
  only?: ReadonlyArray<Ask["kind"]>;
  limit?: number;
  className?: string;
}) {
  const t = useTranslations("asks");
  const state = useAsks();
  const shown = state.asks.filter((ask) => !only || only.includes(ask.kind)).slice(0, limit);
  if (shown.length === 0) return null;
  return (
    <section aria-label={t("title")} className={cn("flex flex-col gap-2", className)}>
      <ul className="flex flex-col gap-2">
        {shown.map((ask) => (
          <li key={ask.id}>
            <AskCard ask={ask} state={state} />
          </li>
        ))}
      </ul>
    </section>
  );
}
