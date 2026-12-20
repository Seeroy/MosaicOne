"use client";

import { parsePeriod, type Period } from "@mosaic/calendar/phrase";
import { Input } from "@mosaic/ui/components/ui/input";
import { MagnifyingGlass } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";

/** "Next week", "15 march", "in 2 months", parsed without a model */
export function PeriodSearch({
  today,
  onPick,
}: {
  today: string;
  onPick: (period: Period) => void;
}) {
  const t = useTranslations("calendar.phrase");
  const [text, setText] = useState("");
  const [unknown, setUnknown] = useState(false);
  const hint = useId();
  return (
    <form
      role="search"
      className="flex flex-col gap-1"
      onSubmit={(submit) => {
        submit.preventDefault();
        const period = parsePeriod(text, today);
        setUnknown(period === null && text.trim() !== "");
        if (!period) return;
        setText("");
        onPick(period);
      }}
    >
      <div className="relative">
        <MagnifyingGlass
          weight="duotone"
          className="text-muted-foreground pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2"
          aria-hidden="true"
        />
        <Input
          value={text}
          enterKeyHint="go"
          aria-label={t("label")}
          aria-describedby={unknown ? hint : undefined}
          aria-invalid={unknown}
          placeholder={t("placeholder")}
          maxLength={60}
          onChange={(change) => {
            setText(change.target.value);
            setUnknown(false);
          }}
          className="rounded-control pr-2 pl-8 text-sm"
        />
      </div>
      {unknown && (
        <p id={hint} role="status" className="text-muted-foreground px-1 text-xs">
          {t("unknown")}
        </p>
      )}
    </form>
  );
}
