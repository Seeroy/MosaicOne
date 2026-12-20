"use client";

import { CalendarBlank } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import type { Dispatch, SetStateAction } from "react";
import { defaultReminders, type FormState, movedStart } from "./event-form.ts";
import { Field } from "./Field";
import { NativeInput } from "./NativeInput";
import type { CalendarContext } from "./useCalendar.ts";

export function EventWhenField({
  form,
  single,
  context,
  onChange,
}: {
  form: FormState;
  /** one occurrence of a series, which keeps being all day or timed */
  single: boolean;
  context: CalendarContext;
  onChange: Dispatch<SetStateAction<FormState>>;
}) {
  const t = useTranslations("calendar");
  const set = (change: Partial<FormState>): void =>
    onChange((previous) => ({ ...previous, ...change }));
  return (
    <Field icon={CalendarBlank} label={t("event.when")}>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={form.allDay}
          disabled={single}
          onChange={(change) => {
            const allDay = change.target.checked;
            onChange((previous) => ({
              ...previous,
              allDay,
              endDate: allDay ? previous.startDate : previous.endDate,
              reminders: defaultReminders(allDay, context),
            }));
          }}
          className="accent-primary size-4"
        />
        {t("event.allDay")}
      </label>
      <div className="grid grid-cols-2 gap-2">
        <NativeInput
          type="date"
          aria-label={t("event.startDate")}
          value={form.startDate}
          onChange={(change) =>
            change.target.value &&
            onChange((previous) => movedStart(previous, change.target.value, form.startTime))
          }
        />
        {!form.allDay && (
          <NativeInput
            type="time"
            aria-label={t("event.startTime")}
            value={form.startTime}
            onChange={(change) =>
              change.target.value &&
              onChange((previous) => movedStart(previous, form.startDate, change.target.value))
            }
          />
        )}
        <NativeInput
          type="date"
          aria-label={t("event.endDate")}
          value={form.endDate}
          min={form.startDate}
          onChange={(change) => change.target.value && set({ endDate: change.target.value })}
        />
        {!form.allDay && (
          <NativeInput
            type="time"
            aria-label={t("event.endTime")}
            value={form.endTime}
            onChange={(change) => change.target.value && set({ endTime: change.target.value })}
          />
        )}
      </div>
    </Field>
  );
}
