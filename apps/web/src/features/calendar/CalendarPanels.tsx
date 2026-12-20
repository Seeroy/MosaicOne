"use client";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@mosaic/ui/components/ui/dialog";
import { CalendarDots, SlidersHorizontal } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import type { GridItem } from "./calendar-items.ts";
import { CalendarSettingsForm } from "./CalendarSettingsForm";
import { TodayPanel } from "./TodayPanel";
import type { CalendarContext } from "./useCalendar.ts";

export type CalendarPanel = "settings" | "calendars" | "today";

/** The windows a narrow screen opens instead of the side columns, and the settings */
export function CalendarPanels({
  panel,
  items,
  context,
  sidebar,
  onOpen,
  onClose,
}: {
  panel: CalendarPanel | null;
  items: readonly GridItem[];
  context: CalendarContext;
  sidebar: ReactNode;
  onOpen: (item: GridItem) => void;
  onClose: () => void;
}) {
  const t = useTranslations("calendar");
  return (
    <>
      <Dialog open={panel === "today"} onOpenChange={(next) => !next && onClose()}>
        <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-md">
          <DialogTitle className="sr-only">{t("day.title")}</DialogTitle>
          <TodayPanel items={items} context={context} onOpen={onOpen} />
        </DialogContent>
      </Dialog>

      <Dialog open={panel === "settings"} onOpenChange={(next) => !next && onClose()}>
        <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <SlidersHorizontal
                weight="duotone"
                className="text-accent-text size-5"
                aria-hidden="true"
              />
              {t("settings.title")}
            </DialogTitle>
          </DialogHeader>
          <CalendarSettingsForm context={context} onDone={onClose} />
        </DialogContent>
      </Dialog>

      <Dialog open={panel === "calendars"} onOpenChange={(next) => !next && onClose()}>
        <DialogContent className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <CalendarDots
                weight="duotone"
                className="text-accent-text size-5"
                aria-hidden="true"
              />
              {t("calendars.title")}
            </DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-5">{sidebar}</div>
        </DialogContent>
      </Dialog>
    </>
  );
}
