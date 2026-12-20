"use client";

import { Sparkle } from "@phosphor-icons/react";
import { useLocale, useTranslations } from "next-intl";
import { formatClock, formatDay, minutesOf } from "@/features/calendar/calendar-dates";
import { ModuleSlot } from "@/shared/modules/ModuleSlot";
import { useSlot } from "@/shared/modules/useSlot";
import { GoalBar } from "./GoalBar";
import type { DayMessage, Goals } from "./home-model";

export function Hero({
  today,
  message,
  goals,
  hour24,
}: {
  today: string;
  message: DayMessage;
  goals: Goals;
  hour24: boolean;
}) {
  const t = useTranslations("home");
  const locale = useLocale();
  // a module with day goals replaces the core counter
  const kept = useSlot("home.hero").length > 0;
  const day = (date: string): string => formatDay(date, locale, { day: "numeric", month: "long" });

  const text = (): string => {
    switch (message.kind) {
      case "overdue":
        return t("message.overdue", {
          title: message.item.title,
          date: day(message.item.start.slice(0, 10)),
        });
      case "closed":
        return t("message.closed");
      case "progress":
        return t("message.progress", { n: message.left });
      case "next":
        return t("message.next", {
          time: formatClock(minutesOf(message.item.start), hour24),
          title: message.item.title,
        });
      case "free":
        return t("message.free");
      default:
        return message satisfies never;
    }
  };

  return (
    <div className="flex flex-1 flex-col justify-center gap-3 py-1 sm:gap-4 xl:py-2">
      <p className="text-muted-foreground text-sm">
        {t("yourDay", {
          date: formatDay(today, locale, { weekday: "long", day: "numeric", month: "long" }),
        })}
      </p>
      <h1 className="max-w-[13ch] text-[clamp(28px,3.6vw,46px)] leading-[1.08] font-semibold tracking-tight">
        {t("headline")}
      </h1>
      <p className="flex items-center gap-3 text-sm leading-snug">
        <span className="bg-accent-soft text-accent-text rounded-control grid size-9 shrink-0 place-items-center">
          <Sparkle weight="duotone" className="size-5" aria-hidden="true" />
        </span>
        {message.kind === "overdue" ? (
          <span className="flex flex-col">
            <span className="self-start font-medium shadow-[inset_0_-0.34em_0_color-mix(in_oklab,var(--danger)_42%,transparent)]">
              {t("message.overdueTitle")}
            </span>
            <span className="text-muted-foreground text-[13px]">{text()}</span>
          </span>
        ) : (
          <span>{text()}</span>
        )}
      </p>
      {kept ? <ModuleSlot slot="home.hero" props={{ date: today }} /> : <GoalBar goals={goals} />}
    </div>
  );
}
