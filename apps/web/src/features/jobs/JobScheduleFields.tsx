"use client";

import { Segmented, type SegmentedOption } from "@mosaic/ui/components/segmented";
import { SettingRow } from "@mosaic/ui/components/setting-row";
import { Input } from "@mosaic/ui/components/ui/input";
import { Label } from "@mosaic/ui/components/ui/label";
import { ToggleChip, ToggleGroup } from "@mosaic/ui/components/ui/toggle";
import {
  Briefcase,
  CalendarCheck,
  CalendarDots,
  CalendarX,
  Repeat,
  Sun,
} from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import type { FieldState } from "@/shared/errors/useFieldErrors";
import type { JobDraft } from "./job-draft.ts";
import { type Frequency, WEEKDAYS, type Weekday } from "./job-schedule.ts";

export function JobScheduleFields({
  draft,
  customRule,
  rule,
  time,
  onChange,
}: {
  draft: JobDraft;
  /** a rule without a preset, offered as one more choice */
  customRule: string | null;
  rule: FieldState;
  time: FieldState;
  onChange: (change: Partial<JobDraft>) => void;
}) {
  const t = useTranslations("jobs");
  const frequencies: Array<SegmentedOption<Frequency>> = [
    { value: "daily", icon: Sun, label: t("form.daily") },
    { value: "everyTwoDays", icon: CalendarDots, label: t("form.everyTwoDays") },
    { value: "weekdays", icon: Briefcase, label: t("form.weekdays") },
    { value: "weekly", icon: CalendarCheck, label: t("form.weekly") },
    ...(customRule === null ? [] : [{ value: "custom" as const, icon: Repeat, label: customRule }]),
  ];
  return (
    <div className="flex flex-col gap-3">
      <Segmented
        label={t("form.frequency")}
        value={draft.frequency}
        onChange={(frequency) => onChange({ frequency })}
        options={frequencies}
        className="flex-wrap self-start"
      />
      {draft.frequency === "weekly" && (
        <ToggleGroup<Weekday>
          multiple
          aria-label={t("form.days")}
          value={[...draft.days]}
          onValueChange={(days) => onChange({ days })}
        >
          {WEEKDAYS.map((day) => (
            <ToggleChip<Weekday> key={day} value={day} className="h-9 min-w-11 pointer-coarse:h-11">
              {t(`weekday.${day}`)}
            </ToggleChip>
          ))}
        </ToggleGroup>
      )}
      {draft.frequency === "weekdays" && (
        <SettingRow
          icon={CalendarX}
          title={t("form.skipHolidays")}
          description={t("form.skipHolidaysHint")}
          checked={draft.skipHolidays}
          onCheckedChange={(skipHolidays) => onChange({ skipHolidays })}
        />
      )}
      {rule.error}
      <div className="flex flex-col gap-1.5 sm:max-w-40">
        <Label htmlFor="job-time">{t("form.time")}</Label>
        <Input
          id="job-time"
          type="time"
          className="font-mono"
          value={draft.time}
          onChange={(event) => onChange({ time: event.target.value })}
          {...time.control}
        />
        {time.error}
      </div>
    </div>
  );
}
