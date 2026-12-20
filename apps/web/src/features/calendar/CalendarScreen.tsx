"use client";

import { useTranslations } from "next-intl";
import { toProblem } from "@/shared/api/problem";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { useCalendarContext, useCalendars } from "./useCalendar";
import { CalendarBody } from "./CalendarBody";

export function CalendarScreen() {
  const t = useTranslations("calendar");
  const { context, error } = useCalendarContext();
  const calendars = useCalendars();

  if (error || calendars.isError) {
    return (
      <div className="p-5">
        <ProblemNotice problem={toProblem(error ?? calendars.error)} />
      </div>
    );
  }
  if (!context || !calendars.data) {
    return (
      <div role="status" className="text-muted-foreground grid h-full place-items-center text-sm">
        {t("loading")}
      </div>
    );
  }
  return <CalendarBody context={context} calendars={calendars.data.calendars} />;
}
