"use client";

import { Button } from "@mosaic/ui/components/ui/button";
import { ArrowsClockwise, CloudSlash } from "@phosphor-icons/react";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import { useConnection } from "./connection-context.ts";
import { useFreshness } from "./useFreshness.ts";

/** Shows from when the data is, until the hub answers and the screen refetches */
export function FreshnessNote() {
  const t = useTranslations("freshness");
  const format = useFormatter();
  const connection = useConnection();
  const freshness = useFreshness();
  const [checking, setChecking] = useState(false);
  if (freshness.kind === "live") return null;

  const day = (date: Date): string => format.dateTime(date, { dateStyle: "short" });
  const since = freshness.since === null ? null : new Date(freshness.since);
  const time =
    since &&
    format.dateTime(since, {
      hour: "2-digit",
      minute: "2-digit",
      // older days are shown by date, not time
      ...(day(since) !== day(new Date()) && { day: "numeric", month: "short" }),
    });
  const offline = freshness.kind === "offline";
  const Icon = offline ? CloudSlash : ArrowsClockwise;

  const check = async (): Promise<void> => {
    setChecking(true);
    await connection.check();
    setChecking(false);
  };

  return (
    <div
      role="status"
      className="border-warn/40 bg-warn/10 flex min-h-9 shrink-0 items-center gap-2.5 border-b px-3 py-1 text-xs sm:px-5"
    >
      <Icon
        weight="duotone"
        className={
          offline
            ? "text-warn size-4 shrink-0"
            : "text-warn size-4 shrink-0 animate-spin motion-reduce:animate-none"
        }
        aria-hidden="true"
      />
      <p className="flex min-w-0 flex-1 flex-wrap gap-x-2">
        <span className="font-medium">{t(freshness.kind)}</span>
        {time && <span className="font-mono">{t("since", { time })}</span>}
        {offline && freshness.missing && (
          <span className="text-muted-foreground">{t("missing")}</span>
        )}
      </p>
      {offline && (
        <Button variant="ghost" size="sm" loading={checking} onClick={() => void check()}>
          <ArrowsClockwise weight="bold" aria-hidden="true" />
          {t("check")}
        </Button>
      )}
    </div>
  );
}
