"use client";

import { Segmented } from "@mosaic/ui/components/segmented";
import { Button } from "@mosaic/ui/components/ui/button";
import {
  CalendarBlank,
  CalendarDot,
  CalendarDots,
  CaretLeft,
  CaretRight,
  Columns,
  GridFour,
  ListBullets,
  Plus,
  SlidersHorizontal,
  SquaresFour,
  Sun,
} from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import type { CalendarPanel } from "./CalendarPanels";
import { isView, type View, VIEWS } from "./calendar-dates.ts";

const VIEW_ICONS = {
  day: CalendarDot,
  threeDays: Columns,
  week: CalendarDots,
  month: GridFour,
  schedule: ListBullets,
  year: SquaresFour,
} as const;

export function CalendarHeader({
  title,
  view,
  isToday,
  onView,
  onToday,
  onStep,
  onCreate,
  onPanel,
}: {
  title: string;
  view: View;
  isToday: boolean;
  onView: (view: View) => void;
  onToday: () => void;
  onStep: (direction: 1 | -1) => void;
  onCreate: () => void;
  onPanel: (panel: CalendarPanel) => void;
}) {
  const t = useTranslations("calendar");
  return (
    <header className="flex flex-wrap items-center gap-x-3 gap-y-2">
      <h1 className="flex min-w-0 items-center gap-2 text-xl font-semibold tracking-tight">
        <CalendarBlank
          weight="duotone"
          className="text-accent-text size-6 shrink-0"
          aria-hidden="true"
        />
        <span className="truncate" aria-live="polite">
          {title}
        </span>
      </h1>
      <div
        data-tour="calendar-views"
        className="ml-auto flex max-w-full min-w-0 flex-wrap items-center gap-1.5"
      >
        <Button variant="secondary" onClick={onToday}>
          {t("today")}
        </Button>
        <span className="flex">
          <Button variant="ghost" size="icon" aria-label={t("previous")} onClick={() => onStep(-1)}>
            <CaretLeft weight="bold" />
          </Button>
          <Button variant="ghost" size="icon" aria-label={t("next")} onClick={() => onStep(1)}>
            <CaretRight weight="bold" />
          </Button>
        </span>
        <Segmented
          className="max-sm:order-last max-sm:w-full"
          label={t("viewLabel")}
          value={view}
          onChange={(next) => isView(next) && onView(next)}
          options={VIEWS.map((item) => ({
            value: item,
            icon: VIEW_ICONS[item],
            label: t(`views.${item}`),
          }))}
        />
        {isToday && (
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("day.title")}
            onClick={() => onPanel("today")}
            className="xl:hidden"
          >
            <Sun weight="duotone" />
          </Button>
        )}
        <Button
          variant="ghost"
          size="icon"
          aria-label={t("calendars.title")}
          onClick={() => onPanel("calendars")}
          className="lg:hidden"
        >
          <CalendarDots weight="duotone" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          aria-label={t("settings.title")}
          onClick={() => onPanel("settings")}
        >
          <SlidersHorizontal weight="duotone" />
        </Button>
        <Button variant="primary" onClick={onCreate}>
          <Plus weight="bold" />
          <span className="hidden sm:inline">{t("create")}</span>
          <span className="sr-only sm:hidden">{t("create")}</span>
        </Button>
      </div>
    </header>
  );
}
