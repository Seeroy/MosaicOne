"use client";

import { Check } from "@phosphor-icons/react";
import { Logo } from "@mosaic/ui/components/logo";
import { cn } from "@mosaic/ui/lib/utils";
import { useTranslations } from "next-intl";
import type { StepMeta } from "./steps.tsx";

/** A column on desktop, a scrolling strip on a phone */
export function StepRail({ steps, current }: { steps: readonly StepMeta[]; current: number }) {
  const t = useTranslations("onboarding");
  return (
    <nav
      aria-label={t("steps")}
      className="bg-surface-warm flex shrink-0 gap-1 overflow-x-auto p-3 md:w-[260px] md:flex-col md:gap-0 md:overflow-x-visible md:overflow-y-auto md:p-5"
    >
      <Logo className="mb-5 hidden self-start px-1 md:inline-flex" />
      {steps.map((step, index) => {
        const done = index < current;
        const active = index === current;
        const Icon = step.icon;
        return (
          <div key={step.key} className="flex shrink-0 flex-col md:shrink">
            <div
              aria-current={active ? "step" : undefined}
              className={cn(
                "flex items-center gap-3 rounded-control p-2",
                active && "bg-surface-solid shadow-sm",
              )}
            >
              <span
                className={cn(
                  "grid size-[30px] shrink-0 place-items-center rounded-small",
                  done
                    ? "bg-success/15 text-success"
                    : active
                      ? "bg-accent-soft text-accent-text"
                      : "bg-track text-meta",
                )}
              >
                {done ? (
                  <Check weight="bold" className="size-4" />
                ) : (
                  <Icon weight="duotone" className="size-4" />
                )}
              </span>
              <span className="hidden min-w-0 flex-col md:flex">
                <span className="text-[13px] font-semibold">{t(`step.${step.key}.name`)}</span>
                <span className="text-meta text-xs">
                  {done
                    ? t("state.done")
                    : active
                      ? t("state.now")
                      : step.skippable
                        ? t("state.optional")
                        : t("state.next")}
                </span>
              </span>
            </div>
            {index < steps.length - 1 && (
              <span
                aria-hidden="true"
                className={cn(
                  "ml-[22px] hidden h-3 w-0.5 md:block",
                  done ? "bg-success/55" : "bg-track",
                )}
              />
            )}
          </div>
        );
      })}
    </nav>
  );
}
