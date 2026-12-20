"use client";

import { SlidersHorizontal } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { SettingsPage } from "@/features/settings/SettingsPage";
import { toProblem } from "@/shared/api/problem";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { CalendarSettingsForm } from "./CalendarSettingsForm";
import { useCalendarContext } from "./useCalendar";

export function CalendarSettingsScreen() {
  const t = useTranslations("calendar");
  const { context, error } = useCalendarContext();
  return (
    <SettingsPage subtitle={t("settings.subtitle")}>
      {error ? <ProblemNotice problem={toProblem(error)} /> : null}
      {context && (
        <section className="bg-surface-solid border-border rounded-card border p-5 shadow-(--elev-card)">
          <h2 className="mb-4 flex items-center gap-2 text-base font-semibold">
            <SlidersHorizontal
              weight="duotone"
              className="text-accent-text size-5"
              aria-hidden="true"
            />
            {t("settings.title")}
          </h2>
          <CalendarSettingsForm context={context} />
        </section>
      )}
    </SettingsPage>
  );
}
