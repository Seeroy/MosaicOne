import { useState } from "react";
import type { DayPlan } from "./plan-api.ts";
import { PlanBlockRow } from "./PlanBlockRow.tsx";
import type { Strings } from "./strings.ts";

/** The blocks of a day in order; a row is dragged or stepped to another place */
export function PlanBlocks({
  blocks,
  busy,
  t,
  onMove,
}: {
  blocks: DayPlan["blocks"];
  busy: boolean;
  t: Strings;
  onMove: (taskId: string, to: number) => void;
}) {
  const [dragged, setDragged] = useState<string | null>(null);
  return (
    <ol className="flex flex-col gap-1.5" aria-label={t["plan.title"]}>
      {blocks.map((block, index) => (
        <PlanBlockRow
          key={block.taskId}
          block={block}
          first={index === 0}
          last={index === blocks.length - 1}
          busy={busy}
          t={t}
          onDrag={(started) => setDragged(started ? block.taskId : null)}
          onDrop={() => {
            if (dragged !== null && dragged !== block.taskId) onMove(dragged, index);
          }}
          onStep={(by) => onMove(block.taskId, index + by)}
        />
      ))}
    </ol>
  );
}
