"use client";

import { cn } from "@mosaic/ui/lib/utils";
import { Check, Stack } from "@phosphor-icons/react";
import { useLocale, useTranslations } from "next-intl";
import { OWN_FEEDBACK } from "@/shared/api/mutation-feedback";
import { toProblem } from "@/shared/api/problem";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { type CalendarContext, useLayers, useSaveSettings } from "./useCalendar";

export function LayerList({ context }: { context: CalendarContext }) {
  const t = useTranslations("calendar.layers");
  const locale = useLocale();
  const layers = useLayers();
  const save = useSaveSettings(OWN_FEEDBACK);
  const hidden = context.settings.hiddenLayers;

  if (layers.error) return <ProblemNotice problem={toProblem(layers.error)} />;
  if (!layers.data || layers.data.layers.length === 0) return null;

  const moduleName = (layer: { moduleName: { ru: string; en: string } }): string =>
    locale === "en" ? layer.moduleName.en : layer.moduleName.ru;

  const toggle = (key: string): void => {
    const next = hidden.includes(key) ? hidden.filter((item) => item !== key) : [...hidden, key];
    save.mutate({ body: { ...context.settings, hiddenLayers: next } });
  };

  return (
    <section aria-label={t("title")} className="flex flex-col gap-1">
      <h2 className="text-meta flex items-center gap-1.5 px-1 text-xs font-medium tracking-wide uppercase">
        <Stack weight="duotone" className="size-4" aria-hidden="true" />
        {t("title")}
      </h2>
      <ul className="flex flex-col">
        {layers.data.layers.map((layer) => {
          const on = !hidden.includes(layer.key);
          return (
            <li key={layer.key} data-cal={layer.color}>
              <button
                type="button"
                role="switch"
                aria-checked={on}
                onClick={() => toggle(layer.key)}
                className="hover:bg-surface-warm focus-visible:ring-ring rounded-control flex w-full min-w-0 items-center gap-2.5 px-2 py-1.5 text-left text-sm outline-none focus-visible:ring-2"
              >
                <span
                  className={cn(
                    "grid size-4 shrink-0 place-items-center rounded-full border-2 border-(--c)",
                    on && "bg-(--c)",
                  )}
                >
                  {on && <Check weight="bold" className="text-primary-foreground size-2.5" />}
                </span>
                {/* two lines so a narrow panel does not cut both names, equal names are shown once */}
                <span className="flex min-w-0 flex-col">
                  <span className={cn("truncate", !on && "text-muted-foreground")}>
                    {layer.title}
                  </span>
                  {moduleName(layer) !== layer.title && (
                    <span className="text-muted-foreground truncate text-xs">
                      {moduleName(layer)}
                    </span>
                  )}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
      <FailureNotice error={save.error} />
    </section>
  );
}
