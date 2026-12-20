"use client";

import { SharedKeysCard } from "@/features/ai-settings/SharedKeysCard";
import { useMyRights } from "@/shared/rights/useMyRights.ts";
import { AiStep } from "./AiStep.tsx";

/** What the assistant of this person runs on: the shared models, a key of their own, or both */
export function WelcomeAiStep() {
  const mine = useMyRights();
  if (!mine) return null;
  return (
    <div className="flex flex-col gap-4">
      <SharedKeysCard />
      {mine.rights.ownAiKeys && <AiStep />}
    </div>
  );
}
