"use client";

import { SettingRow } from "@mosaic/ui/components/setting-row";
import { Button } from "@mosaic/ui/components/ui/button";
import { Segmented } from "@mosaic/ui/components/segmented";
import {
  Clock,
  DeviceMobile,
  Desktop,
  GlobeHemisphereWest,
  GridFour,
  MagnetStraight,
  Hash,
  Hourglass,
  Bell,
  Rows,
  CalendarBlank,
  ArrowsOutLineVertical,
  Briefcase,
  Coffee,
  ListBullets,
  Sun,
  CalendarDots,
} from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { INLINE_ERROR } from "@/shared/api/mutation-feedback";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { VIEWS, isView } from "./calendar-dates";
import { Field } from "./Field";
import { SelectField } from "@mosaic/ui/components/select-field";
import { useReminderLabel } from "./useReminderLabel";
import { type CalendarContext, useSaveSettings } from "./useCalendar";

type Draft = CalendarContext["settings"];

const DURATIONS = [15, 30, 45, 60, 90, 120] as const;
const REMINDER_DEFAULTS = [0, 5, 10, 15, 30, 60] as const;
const SNAPS = [5, 10, 15, 30] as const;

/** Keeps the saved zone even if the browser spells it differently */
function zones(saved: string | null): string[] {
  const known = Intl.supportedValuesOf("timeZone");
  return saved && !known.includes(saved) ? [saved, ...known] : known;
}

const hourOptions = (from: number, to: number) =>
  Array.from({ length: to - from + 1 }, (_, index) => from + index).map((hour) => ({
    value: String(hour),
    label: `${String(hour).padStart(2, "0")}:00`,
  }));

/** Saved on the server, shared by all devices */
export function CalendarSettingsForm({
  context,
  onDone,
}: {
  context: CalendarContext;
  onDone?: () => void;
}) {
  const t = useTranslations("calendar");
  const [draft, setDraft] = useState<Draft>(context.settings);
  const save = useSaveSettings(INLINE_ERROR);
  const reminderLabel = useReminderLabel();
  const set = <Key extends keyof Draft>(key: Key, value: Draft[Key]): void =>
    setDraft((previous) => ({ ...previous, [key]: value }));

  const viewSelect = (key: "defaultViewDesktop" | "defaultViewMobile", id: string) => (
    <SelectField
      id={id}
      value={draft[key]}
      onValueChange={(view) => {
        if (isView(view)) set(key, view);
      }}
      options={VIEWS.map((view) => ({ value: view, label: t(`views.${view}`) }))}
    />
  );

  const hoursValid = draft.dayEndHour > draft.dayStartHour;

  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(submit) => {
        submit.preventDefault();
        if (hoursValid) save.mutate({ body: draft }, { onSuccess: () => onDone?.() });
      }}
    >
      <Field icon={Desktop} label={t("settings.viewDesktop")} htmlFor="set-view-desktop">
        {viewSelect("defaultViewDesktop", "set-view-desktop")}
      </Field>
      <Field icon={DeviceMobile} label={t("settings.viewMobile")} htmlFor="set-view-mobile">
        {viewSelect("defaultViewMobile", "set-view-mobile")}
      </Field>

      <Field icon={CalendarBlank} label={t("settings.weekStart")}>
        <Segmented
          label={t("settings.weekStart")}
          value={String(draft.weekStart)}
          onChange={(value) => {
            const day = Number(value);
            if (day === 0 || day === 1 || day === 6) set("weekStart", day);
          }}
          options={[
            { value: "1", icon: Briefcase, label: t("settings.monday") },
            { value: "6", icon: Coffee, label: t("settings.saturday") },
            { value: "0", icon: Sun, label: t("settings.sunday") },
          ]}
          className="self-start"
        />
        <SettingRow
          icon={CalendarDots}
          title={t("settings.showWeekends")}
          checked={draft.showWeekends}
          onCheckedChange={(value) => set("showWeekends", value)}
        />
      </Field>

      <Field icon={Clock} label={t("settings.hours")}>
        <div className="grid grid-cols-2 gap-2">
          <SelectField
            aria-label={t("settings.dayStart")}
            value={String(draft.dayStartHour)}
            onValueChange={(value) => set("dayStartHour", Number(value))}
            options={hourOptions(0, 23)}
          />
          <SelectField
            aria-label={t("settings.dayEnd")}
            value={String(draft.dayEndHour)}
            invalid={!hoursValid}
            onValueChange={(value) => set("dayEndHour", Number(value))}
            options={hourOptions(1, 24)}
          />
        </div>
        {!hoursValid && <p className="text-danger text-xs">{t("settings.hoursInvalid")}</p>}
      </Field>

      <Field icon={Rows} label={t("settings.density")}>
        <Segmented
          label={t("settings.density")}
          value={draft.density}
          onChange={(value) => set("density", value)}
          options={[
            { value: "compact", icon: Rows, label: t("settings.compact") },
            { value: "normal", icon: ListBullets, label: t("settings.normal") },
            { value: "comfortable", icon: ArrowsOutLineVertical, label: t("settings.comfortable") },
          ]}
          className="self-start"
        />
      </Field>

      <Field icon={Hash} label={t("settings.display")}>
        <SettingRow
          icon={Hash}
          title={t("settings.weekNumbers")}
          checked={draft.weekNumbers}
          onCheckedChange={(value) => set("weekNumbers", value)}
        />
        <SettingRow
          icon={Clock}
          title={t("settings.hour24")}
          checked={draft.hour24}
          onCheckedChange={(value) => set("hour24", value)}
        />
      </Field>

      <Field icon={GlobeHemisphereWest} label={t("settings.secondZone")} htmlFor="set-zone">
        <SelectField
          id="set-zone"
          value={draft.secondTimeZone ?? "none"}
          onValueChange={(value) => set("secondTimeZone", value === "none" ? null : value)}
          options={[
            { value: "none", label: t("settings.noSecondZone") },
            ...zones(draft.secondTimeZone).map((zone) => ({
              value: zone,
              label: zone.replaceAll("_", " "),
            })),
          ]}
        />
      </Field>

      <Field icon={MagnetStraight} label={t("settings.snap")}>
        <Segmented
          label={t("settings.snap")}
          value={String(draft.snapMinutes)}
          onChange={(value) => {
            const minutes = Number(value);
            if (minutes === 5 || minutes === 10 || minutes === 15 || minutes === 30)
              set("snapMinutes", minutes);
          }}
          options={SNAPS.map((minutes) => ({
            value: String(minutes),
            icon: Clock,
            label: t("settings.minutes", { n: minutes }),
          }))}
          className="self-start"
        />
      </Field>

      <Field icon={Hourglass} label={t("settings.duration")} htmlFor="set-duration">
        <SelectField
          id="set-duration"
          value={String(draft.defaultDurationMinutes)}
          onValueChange={(value) => set("defaultDurationMinutes", Number(value))}
          options={DURATIONS.map((minutes) => ({
            value: String(minutes),
            label: t("settings.minutes", { n: minutes }),
          }))}
        />
      </Field>

      <Field icon={Bell} label={t("settings.reminder")} htmlFor="set-reminder">
        <SelectField
          id="set-reminder"
          value={String(draft.defaultReminderMinutes ?? "none")}
          onValueChange={(value) =>
            set("defaultReminderMinutes", value === "none" ? null : Number(value))
          }
          options={[
            { value: "none", label: t("settings.noReminder") },
            ...REMINDER_DEFAULTS.map((minutes) => ({
              value: String(minutes),
              label: reminderLabel(minutes),
            })),
          ]}
        />
      </Field>

      <FailureNotice error={save.error} />

      <div className="flex items-center justify-end gap-2">
        {onDone && (
          <Button type="button" variant="ghost" onClick={onDone}>
            {t("event.cancel")}
          </Button>
        )}
        <Button type="submit" variant="primary" disabled={!hoursValid} loading={save.isPending}>
          <GridFour weight="bold" />
          {t("settings.save")}
        </Button>
      </div>
    </form>
  );
}
