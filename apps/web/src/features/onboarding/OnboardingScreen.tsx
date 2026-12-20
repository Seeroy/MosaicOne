"use client";

import {
  completeOnboardingMutation,
  getOnboardingOptions,
  getOnboardingQueryKey,
  getPrivacyOptions,
  setOnboardingStepMutation,
  getPrivacyQueryKey,
  setPrivacyMutation,
} from "@mosaic/api-client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { startTransition, useState } from "react";
import { QUIET_SUCCESS } from "@/shared/api/mutation-feedback";
import { toProblem } from "@/shared/api/problem";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { markDirection } from "@/shared/navigation/transitions";
import { ImportStep } from "./ImportStep";
import { MemoryStep } from "./MemoryStep";
import { JobsStep } from "./JobsStep";
import { LookStep } from "./LookStep";
import { ModulesStep } from "./ModulesStep.tsx";
import { AiStep } from "./AiStep.tsx";
import { StatisticsStep } from "./StatisticsStep.tsx";
import { SecurityStep } from "./SecurityStep.tsx";
import { STEPS, type StepKey } from "./steps.tsx";
import { OnboardingFinish } from "./OnboardingFinish.tsx";
import { WizardFrame } from "./WizardFrame.tsx";

const BODIES: Record<StepKey, () => React.ReactNode> = {
  look: () => <LookStep />,
  security: () => <SecurityStep />,
  statistics: () => <StatisticsStep />,
  ai: () => <AiStep />,
  modules: () => <ModulesStep />,
  import: () => <ImportStep />,
  memory: () => <MemoryStep />,
  jobs: () => <JobsStep />,
};

/** Sets the installation up, so only the administrator sees it */
export function OnboardingScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const state = useQuery(getOnboardingOptions());
  const remember = useMutation({ ...setOnboardingStepMutation(), meta: QUIET_SUCCESS });
  const complete = useMutation({ ...completeOnboardingMutation(), meta: QUIET_SUCCESS });
  const [step, setStep] = useState<number | null>(null);
  const privacy = useQuery(getPrivacyOptions());
  const consent = useMutation({
    ...setPrivacyMutation(),
    meta: QUIET_SUCCESS,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: getPrivacyQueryKey() }),
  });

  const current = step ?? Math.min(state.data?.step ?? 0, STEPS.length);

  const go = (next: number): void => {
    // moving past the statistics step answers it with the switch value, nothing is sent before
    if (STEPS[current]?.key === "statistics" && next > current && privacy.data?.send === null) {
      consent.mutate({ body: { send: !privacy.data.locked } });
    }
    startTransition(() => {
      markDirection(next > current);
      setStep(next);
    });
    remember.mutate({ body: { step: next } });
  };

  const open = (): void => {
    complete.mutate(
      {},
      {
        onSuccess: async () => {
          await queryClient.invalidateQueries({ queryKey: getOnboardingQueryKey() });
          router.replace("/");
        },
      },
    );
  };

  if (state.isError)
    return (
      <div className="p-8">
        <ProblemNotice problem={toProblem(state.error)} />
      </div>
    );
  if (!state.data) return null;
  const meta = STEPS[current];
  if (!meta) return <OnboardingFinish onOpen={open} pending={complete.isPending} />;

  return (
    <WizardFrame steps={STEPS} current={current} onGo={go}>
      {BODIES[meta.key]()}
    </WizardFrame>
  );
}
