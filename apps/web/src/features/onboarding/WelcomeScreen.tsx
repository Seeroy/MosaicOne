"use client";

import {
  completeWelcomeMutation,
  getWelcomeOptions,
  getWelcomeQueryKey,
  setWelcomeStepMutation,
} from "@mosaic/api-client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { startTransition, useState } from "react";
import { TotpPanel } from "@/features/security/TotpPanel";
import { QUIET_SUCCESS } from "@/shared/api/mutation-feedback";
import { toProblem } from "@/shared/api/problem";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { markDirection } from "@/shared/navigation/transitions";
import { HelloStep } from "./HelloStep.tsx";
import { LookStep } from "./LookStep";
import { MemoryStep } from "./MemoryStep";
import { WELCOME_STEPS, type WelcomeStepKey } from "./steps.tsx";
import { WelcomeAiStep } from "./WelcomeAiStep.tsx";
import { WelcomeFinish } from "./WelcomeFinish.tsx";
import { WizardFrame } from "./WizardFrame.tsx";

const BODIES: Record<WelcomeStepKey, () => React.ReactNode> = {
  hello: () => <HelloStep />,
  look: () => <LookStep />,
  totp: () => <TotpPanel />,
  ownAi: () => <WelcomeAiStep />,
  memory: () => <MemoryStep />,
};

/** The first run of a person who joined an installation somebody else set up */
export function WelcomeScreen() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const state = useQuery(getWelcomeOptions());
  const remember = useMutation({ ...setWelcomeStepMutation(), meta: QUIET_SUCCESS });
  const complete = useMutation({ ...completeWelcomeMutation(), meta: QUIET_SUCCESS });
  const [step, setStep] = useState<number | null>(null);
  const current = step ?? Math.min(state.data?.step ?? 0, WELCOME_STEPS.length);

  const go = (next: number): void => {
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
          await queryClient.invalidateQueries({ queryKey: getWelcomeQueryKey() });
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
  const meta = WELCOME_STEPS[current];
  if (!meta) return <WelcomeFinish onOpen={open} pending={complete.isPending} />;

  return (
    <WizardFrame steps={WELCOME_STEPS} current={current} onGo={go}>
      {BODIES[meta.key]()}
    </WizardFrame>
  );
}
