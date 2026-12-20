"use client";

import { resumeAt, stepAt } from "./steps.ts";
import { TourIntro } from "./TourIntro";
import { TourStepCard } from "./TourStepCard";
import { showTour, type TourView } from "./tour-view.ts";
import { useTourActions } from "./useTourActions.ts";
import { useTourSteps } from "./useTourSteps.ts";

const go = (id: string | undefined): void => {
  if (id !== undefined) showTour({ kind: "step", id });
};

export function TourRun({
  view,
  seen,
}: {
  view: Exclude<TourView, { kind: "closed" }>;
  seen: readonly string[];
}) {
  const steps = useTourSteps();
  const actions = useTourActions();
  if (!steps) return null;

  if (view.kind === "intro")
    return (
      <TourIntro
        resumed={seen.length > 0}
        onStart={() => go(resumeAt(steps, seen))}
        onSkipAll={() => actions.close(true)}
      />
    );

  const step = stepAt(steps, view.id, seen);
  if (!step) return null;
  const index = steps.indexOf(step);
  const previous = steps[index - 1];

  return (
    <TourStepCard
      step={step}
      position={index + 1}
      total={steps.length}
      onBack={previous ? () => go(previous.id) : null}
      onForward={() => {
        actions.pass(step.id);
        go(steps[index + 1]?.id);
      }}
      onClose={actions.close}
    />
  );
}
