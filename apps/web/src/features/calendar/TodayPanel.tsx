"use client";

import { Clock, NotePencil, PuzzlePiece, Sun, WarningCircle } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { DraftList } from "@/features/drafts/DraftList";
import { useDrafts } from "@/features/drafts/useDrafts";
import { ModuleDraftList } from "@/features/module-drafts/ModuleDraftList";
import { useModuleDrafts } from "@/features/module-drafts/useModuleDrafts";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { ModuleContent } from "@/shared/modules/ModuleContent";
import { useSlot } from "@/shared/modules/useSlot";
import { addDays } from "./calendar-dates";
import { type GridItem, itemsOn } from "./calendar-items";
import { OVERDUE_DAYS, overdueOn } from "./today";
import { type CalendarContext, useGridItems } from "./useCalendar";
import { TodaySection } from "./TodaySection";
import { TodayItemRows } from "./TodayItemRows";

export function TodayPanel({
  items,
  context,
  onOpen,
}: {
  /** the items of today, as the grid has them */
  items: readonly GridItem[];
  context: CalendarContext;
  onOpen: (item: GridItem) => void;
}) {
  const t = useTranslations("calendar.day");
  const { today } = context;
  const past = useGridItems(
    { from: addDays(today, -OVERDUE_DAYS), to: addDays(today, -1) },
    context,
    [],
  );
  const overdue = overdueOn(past.items, today);
  const untimed = itemsOn(items, today).filter((item) => item.allDay);
  const drafts = useDrafts();
  const slot = useSlot("today.sidebar");
  const proposed = useModuleDrafts().drafts.length;
  const empty =
    overdue.length === 0 &&
    untimed.length === 0 &&
    drafts.drafts.length + proposed === 0 &&
    !drafts.isLoading;

  return (
    <div className="flex flex-col gap-5">
      <h2 className="flex items-center gap-2 text-base font-semibold">
        <Sun weight="duotone" className="text-accent-text size-5" aria-hidden="true" />
        {t("title")}
      </h2>
      <FailureNotice error={past.error ?? drafts.error} />
      {empty && <p className="text-muted-foreground text-sm">{t("nothing")}</p>}
      {overdue.length > 0 && (
        <TodaySection
          icon={
            <WarningCircle weight="duotone" className="text-danger size-4" aria-hidden="true" />
          }
          title={t("overdue")}
          count={overdue.length}
        >
          <TodayItemRows items={overdue} dated onOpen={onOpen} />
        </TodaySection>
      )}
      {untimed.length > 0 && (
        <TodaySection
          icon={<Clock weight="duotone" className="size-4" aria-hidden="true" />}
          title={t("untimed")}
          count={untimed.length}
        >
          <TodayItemRows items={untimed} dated={false} onOpen={onOpen} />
        </TodaySection>
      )}
      {drafts.drafts.length > 0 && (
        <TodaySection
          icon={<NotePencil weight="duotone" className="size-4" aria-hidden="true" />}
          title={t("drafts")}
          count={drafts.drafts.length}
        >
          <DraftList state={drafts} />
        </TodaySection>
      )}
      <ModuleDraftList />
      {slot.map((entry) => (
        <TodaySection
          key={entry.id}
          icon={<PuzzlePiece weight="duotone" className="size-4" aria-hidden="true" />}
          title={entry.name}
        >
          <ModuleContent slug={entry.slug} filling={entry.filling} props={{ date: today }} />
        </TodaySection>
      ))}
    </div>
  );
}
