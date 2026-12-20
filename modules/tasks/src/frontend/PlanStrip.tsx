import { useAction, useModuleQueryKey } from "@mosaic/sdk/frontend";
import { Button } from "@mosaic/ui/components/ui/button";
import { Card } from "@mosaic/ui/components/ui/card";
import { CalendarPlus, ClockCounterClockwise, CaretRight, CalendarX } from "@phosphor-icons/react";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { usePlanState } from "./plan-api.ts";
import { PlanDialog } from "./PlanDialog.tsx";
import type { Strings } from "./strings.ts";

/** The plan of today in a card: the button that lays it out, what it holds, and what the last one left open */
export function PlanStrip({
  t,
  date,
  bare = false,
}: {
  t: Strings;
  date?: string | undefined;
  /** inside a card of somebody else */
  bare?: boolean;
}) {
  const Wrapper = bare ? "div" : Card;
  const state = usePlanState(date);
  const { run, busy } = useAction();
  const client = useQueryClient();
  const key = useModuleQueryKey();
  const [planning, setPlanning] = useState<string | null>(null);
  if (!state.data) return null;
  const { blocks, leftover, today } = state.data;
  const shown = state.data.date;
  const open = blocks.filter((block) => !block.done);
  const last = blocks.at(-1);

  const carry = async (action: "tomorrow" | "clear"): Promise<void> => {
    await run({ tool: "tasks.carry_over", input: { date: leftover.date, action } });
    await client.invalidateQueries({ queryKey: key() });
  };

  return (
    <Wrapper className={bare ? "border-border flex flex-col gap-2 border-t pt-3" : "gap-2 p-3"}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm font-medium">
          {last
            ? `${t["plan.title"]}: ${blocks.length - open.length}/${blocks.length} · ${t["plan.until"]} ${last.end}`
            : t["plan.none"]}
        </p>
        <Button size="sm" disabled={shown < today} onClick={() => setPlanning(shown)}>
          <CalendarPlus weight="bold" />
          {last ? t["plan.again"] : t["plan.lay"]}
        </Button>
      </div>
      {open.length > 0 && (
        <ul className="flex flex-col gap-0.5">
          {open.slice(0, 4).map((block) => (
            <li key={block.taskId} className="flex gap-2 text-sm">
              <span className="text-muted-foreground font-mono text-xs leading-5 tabular-nums">
                {block.start}
              </span>
              <span className="min-w-0 truncate">{block.title}</span>
            </li>
          ))}
        </ul>
      )}
      {shown === today && leftover.tasks.length > 0 && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <ClockCounterClockwise weight="duotone" className="size-4" aria-hidden="true" />
          <span className="flex-1">
            {t["plan.left"]}: {leftover.tasks.length}
          </span>
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => void carry("tomorrow")}>
            <CaretRight weight="bold" aria-hidden="true" />
            {t["plan.toToday"]}
          </Button>
          <Button size="sm" variant="ghost" disabled={busy} onClick={() => void carry("clear")}>
            <CalendarX weight="bold" aria-hidden="true" />
            {t["view.clearDue"]}
          </Button>
        </div>
      )}
      <PlanDialog date={planning} t={t} onClose={() => setPlanning(null)} />
    </Wrapper>
  );
}
