"use client";

import { Card } from "@mosaic/ui/components/ui/card";
import { cn } from "@mosaic/ui/lib/utils";
import { useTranslations } from "next-intl";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { formatClock, minutesOf } from "@/features/calendar/calendar-dates";
import { type GridItem, HATCH, isDone, isHatched } from "@/features/calendar/calendar-items";
import { isTickable, LayerTick } from "@/features/calendar/LayerTick";
import {
  RIBBON_COLUMNS,
  RIBBON_FROM,
  RIBBON_LANES,
  RIBBON_STEP,
  RIBBON_TO,
  ribbonOf,
} from "./home-model";

export function DayRibbon({
  items,
  today,
  now,
  hour24,
}: {
  items: readonly GridItem[];
  today: string;
  /** `YYYY-MM-DDTHH:mm` */
  now: string;
  hour24: boolean;
}) {
  const t = useTranslations("home.ribbon");
  const { pills, hidden } = ribbonOf(items, today);
  const minute = minutesOf(now);
  const inside = minute >= RIBBON_FROM && minute < RIBBON_TO;
  const hours = Array.from(
    { length: (RIBBON_TO - RIBBON_FROM) / 60 },
    (_, index) => RIBBON_FROM + index * 60,
  );
  const href = `/calendar?view=day&date=${today}` as const;
  const strip = useRef<HTMLDivElement>(null);
  // on a phone only part fits, so scroll to just before now
  const scrolled = Math.max(
    0,
    Math.min(1, (minute - RIBBON_FROM - 90) / (RIBBON_TO - RIBBON_FROM)),
  );
  useEffect(() => {
    const element = strip.current;
    if (element) element.scrollLeft = element.scrollWidth * scrolled;
  }, [scrolled]);
  return (
    <Card className="gap-3 rounded-[28px] p-4 sm:p-5">
      <div className="flex items-baseline gap-3">
        <h2 className="text-base font-medium">{t("title")}</h2>
        <span className="text-muted-foreground min-w-0 flex-1 truncate text-[12.5px]">
          {t("count", { n: pills.length + hidden })}
        </span>
        <Link
          href={href}
          className="text-accent-text focus-visible:ring-ring rounded-small shrink-0 text-[13px] outline-none focus-visible:ring-2"
        >
          {t("open")}
        </Link>
      </div>
      <div ref={strip} className="overflow-x-auto">
        <div className="relative min-w-[640px] lg:min-w-0">
          <div
            className="text-meta grid pb-2 font-mono text-[11.5px]"
            style={{ gridTemplateColumns: `repeat(${hours.length}, minmax(0, 1fr))` }}
            aria-hidden="true"
          >
            {hours.map((hour) => (
              <span key={hour}>{formatClock(hour, hour24)}</span>
            ))}
          </div>
          <ul
            className="grid gap-y-1.5 py-1.5 [--lane:32px] sm:[--lane:40px]"
            style={{
              gridTemplateColumns: `repeat(${RIBBON_COLUMNS}, minmax(0, 1fr))`,
              gridTemplateRows: `repeat(${RIBBON_LANES}, var(--lane))`,
              backgroundImage: "linear-gradient(to right, var(--border) 1px, transparent 1px)",
              backgroundSize: `${100 / ((RIBBON_TO - RIBBON_FROM) / 60)}% 100%`,
            }}
          >
            {pills.map(({ item, column, span, lane }) => (
              <li
                key={item.key}
                className="min-w-0 px-px"
                style={{ gridColumn: `${column + 1} / span ${span}`, gridRow: lane + 1 }}
              >
                <div
                  data-cal={item.color}
                  className={cn(
                    "border-border-strong flex h-full min-w-0 items-center overflow-hidden rounded-full border px-0.5 text-xs font-medium [&_button]:size-5",
                    isHatched(item) ? HATCH : "bg-surface-warm",
                    isDone(item) && "line-through opacity-60",
                    item.end <= now && !isDone(item) && "opacity-70",
                  )}
                >
                  {isTickable(item) ? (
                    <LayerTick item={item} />
                  ) : (
                    <span
                      className="ml-1.5 size-2 shrink-0 rounded-full bg-(--c)"
                      aria-hidden="true"
                    />
                  )}
                  <Link
                    href={href}
                    title={`${formatClock(minutesOf(item.start), hour24)} ${item.title}`}
                    className="focus-visible:ring-ring flex h-full min-w-0 flex-1 items-center px-1.5 outline-none focus-visible:ring-2 focus-visible:ring-inset"
                  >
                    <span className="truncate">{item.title}</span>
                  </Link>
                </div>
              </li>
            ))}
          </ul>
          {inside && (
            <div
              className="pointer-events-none absolute top-6 bottom-0"
              style={{
                left: `${((minute - RIBBON_FROM) / (RIBBON_COLUMNS * RIBBON_STEP)) * 100}%`,
              }}
            >
              <span
                aria-hidden="true"
                className="bg-primary text-primary-foreground absolute -top-[22px] -translate-x-1/2 rounded-full px-1.5 font-mono text-[11px] font-semibold"
              >
                {formatClock(minute, hour24)}
              </span>
              <div className="bg-primary h-full w-0.5" />
              <span className="sr-only">{t("now", { time: formatClock(minute, hour24) })}</span>
            </div>
          )}
        </div>
      </div>
      {pills.length === 0 && <p className="text-muted-foreground text-sm">{t("empty")}</p>}
    </Card>
  );
}
