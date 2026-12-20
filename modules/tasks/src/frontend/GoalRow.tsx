import { addDays } from "@mosaic/sdk/frontend";
import { ModuleTile } from "@mosaic/ui/components/module-tile";
import { Button } from "@mosaic/ui/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@mosaic/ui/components/ui/dropdown-menu";
import { cn } from "@mosaic/ui/lib/utils";
import { CheckCircle, CheckSquare, Circle, DotsThree, PushPin, X } from "@phosphor-icons/react";
import { dueLabel, type Strings } from "./strings.ts";
import { localToday } from "./tasks-api.ts";
import type { Goal } from "./useGoals.ts";

export function GoalRow({
  goal,
  date,
  busy,
  t,
  onAct,
  onOpen,
}: {
  goal: Goal;
  date: string;
  busy: boolean;
  t: Strings;
  onAct: (tool: string, input: Record<string, unknown>) => void;
  onOpen: () => void;
}) {
  const today = localToday();
  return (
    <li className="flex items-center gap-1">
      <Button
        size="icon-sm"
        variant="ghost"
        disabled={busy}
        aria-pressed={goal.done}
        aria-label={`${goal.done ? t.reopen : t.markDone}: ${goal.title}`}
        onClick={() => onAct("tasks.complete", { id: goal.id, done: !goal.done })}
      >
        {goal.done ? <CheckCircle weight="fill" className="text-accent-text" /> : <Circle />}
      </Button>
      <ModuleTile color="tasks" className="size-6">
        <CheckSquare weight="duotone" className="size-3.5" />
      </ModuleTile>
      <button
        type="button"
        className={cn(
          "focus-visible:ring-ring min-w-0 flex-1 truncate rounded text-left text-sm outline-none focus-visible:ring-2",
          goal.done && "text-muted-foreground line-through",
        )}
        onClick={onOpen}
      >
        {goal.title}
      </button>
      {goal.dueOn && !goal.done && (
        <span
          className={cn(
            "shrink-0 font-mono text-[11px]",
            goal.dueOn < today ? "text-danger" : "text-meta",
          )}
        >
          {dueLabel(goal.dueOn, today, addDays(today, 1), t)}
        </span>
      )}
      {goal.pinned && (
        <PushPin weight="fill" className="text-accent-text size-3.5 shrink-0" aria-hidden="true" />
      )}
      <DropdownMenu>
        <DropdownMenuTrigger
          render={<Button size="icon-sm" variant="ghost" disabled={busy} />}
          aria-label={`${t["goals.more"]}: ${goal.title}`}
        >
          <DotsThree weight="bold" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-52">
          <DropdownMenuItem
            onClick={() =>
              onAct("tasks.set_goals", { date, [goal.pinned ? "reset" : "pin"]: [goal.id] })
            }
          >
            <PushPin weight={goal.pinned ? "fill" : "duotone"} />
            {goal.pinned ? t["goals.unpin"] : t["goals.pin"]}
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => onAct("tasks.set_goals", { date, remove: [goal.id] })}>
            <X />
            {t["goals.remove"]}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </li>
  );
}
