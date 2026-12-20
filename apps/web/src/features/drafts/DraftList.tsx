"use client";

import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import type { useDrafts } from "./useDrafts";
import { DraftRow } from "./DraftRow";

export function DraftList({ state }: { state: ReturnType<typeof useDrafts> }) {
  return (
    <div className="flex flex-col gap-2">
      {state.problem && <ProblemNotice problem={state.problem} />}
      <ul className="flex flex-col gap-2">
        {state.drafts.map((draft) => (
          <DraftRow
            key={draft.call.id}
            draft={draft}
            busy={state.busy.includes(draft.call.id)}
            onDecide={(approve) => void state.decide([draft.call.id], approve)}
          />
        ))}
      </ul>
    </div>
  );
}
