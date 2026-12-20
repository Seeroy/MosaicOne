"use client";

import { Button } from "@mosaic/ui/components/ui/button";
import { Progress } from "@mosaic/ui/components/ui/progress";
import { CaretLeft, SkipForward } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { type ReactNode, useEffect, useRef, useState, ViewTransition } from "react";
import { DIRECTED } from "@/shared/navigation/transitions";
import { ThemeToggle } from "@/shared/theme/ThemeToggle";
import { type BeforeLeave, LeaveGuard } from "./leave-guard.ts";
import { StepRail } from "./StepRail";
import type { StepMeta } from "./steps.tsx";

/** The window of a first run: the rail of steps, the step itself and the way on */
export function WizardFrame({
  steps,
  current,
  onGo,
  children,
}: {
  steps: readonly StepMeta[];
  current: number;
  onGo: (next: number) => void;
  children: ReactNode;
}) {
  const t = useTranslations("onboarding");
  const guard = useRef<BeforeLeave | null>(null);
  const [leaving, setLeaving] = useState(false);

  /** every way off a step but "skip" lets the step keep what was typed into it */
  const move = async (next: number): Promise<void> => {
    if (leaving) return;
    if (guard.current) {
      setLeaving(true);
      const kept = await guard.current();
      setLeaving(false);
      if (!kept) return;
    }
    onGo(next);
  };

  // Enter goes next, except in fields, buttons and dialogs
  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.key !== "Enter") return;
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        target.closest("input, textarea, select, button, a, [role=dialog]")
      )
        return;
      void move(current + 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  const meta = steps[current];
  if (!meta) return null;
  const last = current === steps.length - 1;
  const position = t("stepOf", { n: current + 1, total: steps.length });

  return (
    <div className="grid min-h-dvh place-items-center p-4 md:p-8">
      <div className="absolute top-4 right-4">
        <ThemeToggle />
      </div>
      <div className="bg-surface-solid rounded-card flex h-[min(600px,calc(100dvh-2rem))] w-full max-w-[980px] flex-col overflow-hidden md:h-[min(680px,calc(100dvh-4rem))] shadow-lg ring-1 ring-border md:flex-row">
        <StepRail steps={steps} current={current} />
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          <header className="flex flex-col gap-2 px-6 pt-6 md:px-8">
            <div className="flex items-baseline justify-between gap-3">
              <h1 className="text-[22px] font-semibold">{t(`step.${meta.key}.title`)}</h1>
              <span className="text-muted-foreground shrink-0 font-mono text-[12.5px] whitespace-nowrap">
                {position}
              </span>
            </div>
            <p className="text-muted-foreground text-[13px]">{t(`step.${meta.key}.text`)}</p>
            <Progress value={current + 1} max={steps.length} label={position} className="h-1" />
          </header>
          <ViewTransition default="none" update={DIRECTED}>
            <div className="flex-1 overflow-y-auto px-6 py-6 md:px-8">
              <LeaveGuard value={guard}>{children}</LeaveGuard>
            </div>
          </ViewTransition>
          <footer className="border-border flex items-center gap-3 border-t px-6 py-4 md:px-8">
            <Button
              variant="outline"
              disabled={current === 0 || leaving}
              onClick={() => void move(current - 1)}
            >
              <CaretLeft weight="bold" aria-hidden="true" />
              {t("back")}
            </Button>
            <span className="text-muted-foreground hidden flex-1 text-center text-xs sm:block">
              {t("enterHint")}
            </span>
            <span className="flex-1 sm:hidden" />
            {meta.skippable && !last && (
              <Button variant="outline" onClick={() => onGo(current + 1)}>
                <SkipForward weight="bold" aria-hidden="true" />
                {t("skip")}
              </Button>
            )}
            <Button variant="primary" loading={leaving} onClick={() => void move(current + 1)}>
              {last ? t("finishButton") : t("next")}
            </Button>
          </footer>
        </div>
      </div>
    </div>
  );
}
