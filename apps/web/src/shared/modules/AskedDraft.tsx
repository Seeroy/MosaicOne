"use client";

import type { ModuleDraft } from "@mosaic/api-client";
import type { ActionOutcome } from "@mosaic/sdk/frontend";
import { ModuleDraftCard } from "@/features/module-drafts/ModuleDraftCard";
import { useModuleDrafts } from "@/features/module-drafts/useModuleDrafts";

/** fills a `DialogContent`, the card is the window and names it */
export function AskedDraft({
  initial,
  onDecided,
}: {
  initial: ModuleDraft;
  onDecided: (outcome: ActionOutcome) => void;
}) {
  const state = useModuleDrafts();
  // the list has edits made after the card opened
  const draft = state.drafts.find((candidate) => candidate.id === initial.id) ?? initial;
  return (
    <ModuleDraftCard
      draft={draft}
      state={state}
      place="dialog"
      onDecided={(approved) =>
        onDecided(approved ? { status: "done", result: null } : { status: "declined" })
      }
    />
  );
}
