"use client";

import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@mosaic/ui/components/ui/dialog";
import { ArrowSquareOut, CheckCircle, Clock, Lock, Stack } from "@phosphor-icons/react";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { appPathOf } from "@/shared/telegram/paths.ts";
import { addDays, formatClock, formatDay, minutesOf } from "./calendar-dates";
import { canMove, type GridItem, isDone } from "./calendar-items";
import { LayerItemActions } from "./LayerItemActions";
import type { CalendarContext } from "./useCalendar";

function whenOf(item: GridItem, locale: string, hour24: boolean, allDay: string): string {
  const day = (wall: string): string =>
    formatDay(wall.slice(0, 10), locale, { weekday: "short", day: "numeric", month: "long" });
  if (item.allDay) {
    const last = addDays(item.end.slice(0, 10), -1);
    const first = item.start.slice(0, 10);
    return `${first === last ? day(first) : `${day(first)} – ${day(last)}`} · ${allDay}`;
  }
  return `${day(item.start)} · ${formatClock(minutesOf(item.start), hour24)}`;
}

export function LayerItemDialog({
  item,
  context,
  onClose,
}: {
  item: GridItem | null;
  context: CalendarContext;
  onClose: () => void;
}) {
  const t = useTranslations("calendar");
  const locale = useLocale();
  const source = item?.source.kind === "layer" ? item.source : null;
  return (
    <Dialog open={source !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-sm">
        {item && source && (
          <div data-cal={item.color} className="flex flex-col gap-3">
            <DialogHeader>
              <DialogTitle className="flex items-start gap-2 pr-8 text-base leading-snug">
                <span
                  className="mt-1.5 size-2.5 shrink-0 rounded-full bg-(--c)"
                  aria-hidden="true"
                />
                {item.title}
              </DialogTitle>
            </DialogHeader>
            <p className="text-muted-foreground flex items-center gap-2 text-sm">
              <Clock weight="duotone" className="size-4 shrink-0" aria-hidden="true" />
              {whenOf(item, locale, context.settings.hour24, t("allDay"))}
            </p>
            <p className="text-muted-foreground flex items-center gap-2 text-sm">
              <Stack weight="duotone" className="size-4 shrink-0" aria-hidden="true" />
              {locale === "en" ? source.layer.moduleName.en : source.layer.moduleName.ru} ·{" "}
              {source.layer.title}
            </p>
            {isDone(item) && (
              <p className="text-success flex items-center gap-2 text-sm">
                <CheckCircle weight="duotone" className="size-4 shrink-0" aria-hidden="true" />
                {t("layers.done")}
              </p>
            )}
            {!canMove(item) && (
              <p className="text-muted-foreground flex items-center gap-2 text-xs">
                <Lock weight="duotone" className="size-4 shrink-0" aria-hidden="true" />
                {t("layers.readOnly")}
              </p>
            )}
            <LayerItemActions item={source.item} layer={source.layer} onDone={onClose} />
            <Link
              href={appPathOf(source.item.link) ?? `/m/${source.layer.module}`}
              onClick={onClose}
              className="text-accent-text hover:bg-surface-warm focus-visible:ring-ring rounded-control flex h-9 items-center gap-2 self-start px-2 text-sm font-medium outline-none focus-visible:ring-2"
            >
              <ArrowSquareOut weight="duotone" className="size-4" aria-hidden="true" />
              {t("layers.open")}
            </Link>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
