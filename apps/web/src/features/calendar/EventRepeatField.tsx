"use client";

import { SelectField } from "@mosaic/ui/components/select-field";
import { ArrowsClockwise } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { MAX_COUNT } from "./event-form.ts";
import { Field } from "./Field";
import { NativeInput } from "./NativeInput";
import { type Repeat, REPEAT_PRESETS } from "./repeat.ts";

export function EventRepeatField({
  repeat,
  startDate,
  onChange,
}: {
  repeat: Repeat;
  startDate: string;
  onChange: (repeat: Repeat) => void;
}) {
  const t = useTranslations("calendar");
  return (
    <Field icon={ArrowsClockwise} label={t("event.repeat")} htmlFor="event-repeat">
      <div className="grid grid-cols-2 gap-2">
        <SelectField
          id="event-repeat"
          value={repeat.preset}
          onValueChange={(value) => {
            const preset = REPEAT_PRESETS.find((item) => item === value);
            if (preset) onChange({ ...repeat, preset });
          }}
          options={REPEAT_PRESETS.filter(
            (preset) => preset !== "custom" || repeat.preset === "custom",
          ).map((preset) => ({
            value: preset,
            label: preset === "custom" ? (repeat.raw ?? "") : t(`repeat.${preset}`),
          }))}
        />
        {repeat.preset !== "none" && repeat.preset !== "custom" && (
          <SelectField
            aria-label={t("repeat.endsLabel")}
            value={repeat.end.kind}
            onValueChange={(kind) => {
              onChange({
                ...repeat,
                end:
                  kind === "count"
                    ? { kind: "count", count: 10 }
                    : kind === "until"
                      ? { kind: "until", date: startDate }
                      : { kind: "never" },
              });
            }}
            options={[
              { value: "never", label: t("repeat.never") },
              { value: "count", label: t("repeat.count") },
              { value: "until", label: t("repeat.until") },
            ]}
          />
        )}
        {repeat.end.kind === "count" && repeat.preset !== "none" && (
          <NativeInput
            type="number"
            min={1}
            max={MAX_COUNT}
            aria-label={t("repeat.times")}
            value={repeat.end.count}
            onChange={(change) =>
              onChange({
                ...repeat,
                end: {
                  kind: "count",
                  count: Math.min(MAX_COUNT, Math.max(1, Number(change.target.value) || 1)),
                },
              })
            }
          />
        )}
        {repeat.end.kind === "until" && repeat.preset !== "none" && (
          <NativeInput
            type="date"
            aria-label={t("repeat.until")}
            value={repeat.end.date}
            min={startDate}
            onChange={(change) =>
              change.target.value &&
              onChange({
                ...repeat,
                end: { kind: "until", date: change.target.value },
              })
            }
          />
        )}
      </div>
    </Field>
  );
}
