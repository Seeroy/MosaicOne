"use client";

import { useTranslations } from "next-intl";
import { useCalendarContext } from "@/features/calendar/useCalendar";
import { toProblem } from "@/shared/api/problem";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { HomeBody } from "./HomeBody";

/** Works without a model, everything here is data */
export function HomeScreen() {
  const t = useTranslations("calendar");
  const { context, error } = useCalendarContext();
  if (error)
    return (
      <div className="p-5">
        <ProblemNotice problem={toProblem(error)} />
      </div>
    );
  if (!context)
    return (
      <div role="status" className="text-muted-foreground grid h-full place-items-center text-sm">
        {t("loading")}
      </div>
    );
  return <HomeBody context={context} />;
}
