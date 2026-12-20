"use client";

import { FailureNotice } from "@/shared/errors/FailureNotice";
import { useTranslations } from "next-intl";
import type { CalendarContext } from "../calendar/useCalendar";
import { HomeBoard } from "./HomeBoard";
import { useDay } from "./useDay";

export function HomeBody({ context }: { context: CalendarContext }) {
  const t = useTranslations("calendar.layers");
  const day = useDay(context);
  return (
    <div data-under-tabbar className="h-full overflow-y-auto">
      <div className="mx-auto flex w-full max-w-[1080px] flex-col gap-3 px-3 py-4 sm:gap-4 sm:px-8 sm:py-7">
        <FailureNotice error={day.error} />
        {day.failed.length > 0 && (
          <p role="status" className="text-muted-foreground text-sm">
            {t("failed", { names: day.failed.join(", ") })}
          </p>
        )}
        <HomeBoard
          day={{
            today: day.today,
            now: day.now,
            items: day.items,
            overdue: day.overdue,
            hour24: context.settings.hour24,
          }}
        />
      </div>
    </div>
  );
}
