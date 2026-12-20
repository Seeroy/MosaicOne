"use client";

import type { Job } from "@mosaic/api-client";
import { useFormatter, useTranslations } from "next-intl";
import { presetOf } from "./job-schedule";

const PAUSE_REASONS = ["owner", "failures", "limit"] as const;
type PauseReason = (typeof PAUSE_REASONS)[number];
const isPauseReason = (value: string): value is PauseReason =>
  PAUSE_REASONS.some((reason) => reason === value);

export function useJobText(): {
  /** a template names no choice about holidays and gets the default, which skips them */
  schedule(job: Pick<Job, "rrule" | "time"> & Partial<Pick<Job, "skipHolidays">>): string;
  moment(date: Date, timeZone?: string): string;
  /** why a paused job is off, or until when; null for one that is on */
  pauseNote(job: Job): string | null;
  rub(value: number): string;
} {
  const t = useTranslations("jobs");
  const format = useFormatter();
  return {
    schedule(job) {
      const preset = presetOf(job.rrule);
      const time = job.time;
      switch (preset.frequency) {
        case "daily":
          return t("schedule.daily", { time });
        case "everyTwoDays":
          return t("schedule.everyDays", { n: 2, time });
        case "weekdays":
          return job.skipHolidays === false
            ? t("schedule.weekdays", { time })
            : t("schedule.workdays", { time });
        case "weekly":
          return t("schedule.weekly", {
            days: preset.days.map((day) => t(`weekday.${day}`)).join(", "),
            time,
          });
        case "custom":
          return t("schedule.other", { rule: job.rrule, time });
        default:
          return preset.frequency satisfies never;
      }
    },
    moment: (date, timeZone) =>
      format.dateTime(new Date(date), {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
        ...(timeZone !== undefined && { timeZone }),
      }),
    pauseNote(job) {
      if (job.status !== "paused") return null;
      if (job.pausedUntil !== null)
        // a date without time has no zone
        return t("pausedUntilDay", {
          day: format.dateTime(new Date(`${job.pausedUntil}T00:00:00Z`), {
            day: "numeric",
            month: "long",
            timeZone: "UTC",
          }),
        });
      return job.pauseReason && isPauseReason(job.pauseReason)
        ? t(`pausedBy.${job.pauseReason}`)
        : null;
    },
    rub: (value) =>
      format.number(value, { style: "currency", currency: "RUB", maximumFractionDigits: 2 }),
  };
}
