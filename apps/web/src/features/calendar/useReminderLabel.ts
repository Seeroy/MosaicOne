"use client";

import { useTranslations } from "next-intl";

/** An all-day event counts the offset from midnight */
export function useReminderLabel(): (minutes: number) => string {
  const t = useTranslations("calendar");
  return (minutes) => {
    switch (minutes) {
      case 0:
        return t("reminder.atStart");
      case -540:
        return t("reminder.sameMorning");
      case 900:
        return t("reminder.dayBefore");
      case 2340:
        return t("reminder.twoDaysBefore");
      case 9540:
        return t("reminder.weekBefore");
      default:
        if (minutes % 10_080 === 0) return t("reminder.weeks", { n: minutes / 10_080 });
        if (minutes % 1440 === 0) return t("reminder.days", { n: minutes / 1440 });
        if (minutes % 60 === 0) return t("reminder.hours", { n: minutes / 60 });
        return t("reminder.minutes", { n: minutes });
    }
  };
}
