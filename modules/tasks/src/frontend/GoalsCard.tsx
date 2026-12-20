import { useAction, useModuleQueryKey } from "@mosaic/sdk/frontend";
import { Button } from "@mosaic/ui/components/ui/button";
import { Card } from "@mosaic/ui/components/ui/card";
import { cn } from "@mosaic/ui/lib/utils";
import { CaretDown, Target } from "@phosphor-icons/react";
import { useQueryClient } from "@tanstack/react-query";
import { useId, useState } from "react";
import { GoalRow } from "./GoalRow.tsx";
import type { Strings } from "./strings.ts";
import { useGoals } from "./useGoals.ts";

/** The goals of a day as "n/5": tick, pin to keep, or take out; every press has "Undo" */
export function GoalsCard({
  t,
  onOpen,
  date: asked,
  bare = false,
  compact = false,
  title,
}: {
  t: Strings;
  onOpen?: (id: string) => void;
  date?: string | undefined;
  /** inside a card of somebody else, where an empty day is said rather than hidden */
  bare?: boolean;
  /** one line of the count and the bar; the list opens under it */
  compact?: boolean;
  title?: string;
}) {
  const goals = useGoals(asked);
  const { run, busy } = useAction();
  const client = useQueryClient();
  const key = useModuleQueryKey();
  const [listed, setListed] = useState(false);
  const list = useId();
  if (!goals.data) return null;
  if (goals.data.total === 0)
    return bare ? <p className="text-muted-foreground text-sm">{t["goals.none"]}</p> : null;
  const { date, done, total } = goals.data;

  const act = async (tool: string, input: Record<string, unknown>): Promise<void> => {
    await run({ tool, input });
    await client.invalidateQueries({ queryKey: key() });
  };

  const content = (
    <>
      <div className={cn("flex gap-x-4 gap-y-2", compact ? "items-center" : "flex-col")}>
        <h2 className="flex shrink-0 items-center gap-2 text-sm font-semibold">
          <Target weight="duotone" className="text-accent-text size-4" aria-hidden="true" />
          {title ?? t["goals.title"]}
          <span className="font-mono tabular-nums">
            {done}/{total}
          </span>
        </h2>
        <div className={cn("flex gap-1.5", compact && "max-w-80 flex-1")} aria-hidden="true">
          {goals.data.goals.map((goal, index) => (
            <span
              key={goal.id}
              className={cn("h-1.5 flex-1 rounded-full", index < done ? "bg-primary" : "bg-track")}
            />
          ))}
        </div>
        {compact && (
          <Button
            size="icon-sm"
            variant="ghost"
            aria-expanded={listed}
            aria-controls={list}
            aria-label={t["goals.list"]}
            onClick={() => setListed(!listed)}
          >
            <CaretDown
              className={cn(
                "transition-transform motion-reduce:transition-none",
                listed && "rotate-180",
              )}
            />
          </Button>
        )}
      </div>
      <ul id={list} hidden={compact && !listed} className="flex flex-col">
        {goals.data.goals.map((goal) => (
          <GoalRow
            key={goal.id}
            goal={goal}
            date={date}
            busy={busy}
            t={t}
            onAct={(tool, input) => void act(tool, input)}
            onOpen={() => onOpen?.(goal.id)}
          />
        ))}
      </ul>
    </>
  );
  return bare ? (
    <div className="flex flex-col gap-2">{content}</div>
  ) : (
    <Card className="gap-2 p-3">{content}</Card>
  );
}
