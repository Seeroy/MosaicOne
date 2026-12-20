"use client";

import { useTranslations } from "next-intl";
import { useCalendarContext } from "@/features/calendar/useCalendar";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { NowDrafts } from "./NowDrafts";
import { NowGroups } from "./NowGroups";

export function NowPanel() {
  const t = useTranslations("chat.now");
  const { context } = useCalendarContext();
  // a hidden panel would still ask for the day and draw it
  const shown = useMediaQuery("(min-width: 1360px)");
  return (
    <aside
      aria-label={t("title")}
      className="border-border hidden w-72 shrink-0 flex-col gap-4 overflow-y-auto border-l p-4 min-[1360px]:flex"
    >
      <h2 className="text-sm font-semibold">{t("title")}</h2>
      {shown && <NowDrafts />}
      {shown && context && <NowGroups context={context} />}
    </aside>
  );
}
