"use client";

import { Spotlight } from "@mosaic/ui/components/spotlight";
import { useTranslations } from "next-intl";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import type { TourStep } from "./steps.ts";
import { TourFooter } from "./TourFooter";
import { TourHeader } from "./TourHeader";
import { useTourTarget } from "./useTourTarget.ts";

export function TourStepCard({
  step,
  position,
  total,
  onBack,
  onForward,
  onClose,
}: {
  step: TourStep;
  position: number;
  total: number;
  onBack: (() => void) | null;
  /** past the step, read or skipped */
  onForward: () => void;
  onClose: (skipped: boolean) => void;
}) {
  const t = useTranslations("tour.steps");
  const router = useRouter();
  const pathname = usePathname();
  const target = useTourTarget(step.targets);
  const primary = useRef<HTMLButtonElement>(null);
  const last = position === total;

  // once per step, later navigation is up to the owner
  const opened = useRef<string | null>(null);
  useEffect(() => {
    if (opened.current === step.id) return;
    opened.current = step.id;
    if (step.href !== null && step.href !== pathname) router.push(step.href);
  }, [step, pathname, router]);

  const words =
    step.words.kind === "module"
      ? step.words
      : { title: t(`${step.words.key}.title`), text: t(`${step.words.key}.text`) };

  return (
    <Spotlight
      target={target}
      title={words.title}
      text={words.text}
      initialFocus={primary}
      onDismiss={() => onClose(!last)}
      header={
        <TourHeader
          step={step}
          position={position}
          total={total}
          onSkipAll={last ? null : () => onClose(true)}
        />
      }
    >
      <TourFooter
        position={position}
        total={total}
        primary={primary}
        onBack={onBack}
        onSkip={last ? null : onForward}
        onNext={last ? () => onClose(false) : onForward}
      />
    </Spotlight>
  );
}
