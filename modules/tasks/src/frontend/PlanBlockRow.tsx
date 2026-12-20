import { Button } from "@mosaic/ui/components/ui/button";
import { CaretDown, CaretUp, DotsSixVertical } from "@phosphor-icons/react";
import type { DayPlan } from "./plan-api.ts";
import type { Strings } from "./strings.ts";

export function PlanBlockRow({
  block,
  first,
  last,
  busy,
  t,
  onDrag,
  onDrop,
  onStep,
}: {
  block: DayPlan["blocks"][number];
  first: boolean;
  last: boolean;
  busy: boolean;
  t: Strings;
  onDrag: (started: boolean) => void;
  onDrop: () => void;
  onStep: (by: -1 | 1) => void;
}) {
  return (
    <li
      draggable
      onDragStart={() => onDrag(true)}
      onDragEnd={() => onDrag(false)}
      onDragOver={(event) => event.preventDefault()}
      onDrop={onDrop}
      className="border-accent-text/40 bg-accent-text/10 flex items-center gap-2 rounded-xl border border-dashed px-2 py-1.5"
    >
      <DotsSixVertical className="text-muted-foreground size-4 shrink-0 cursor-grab" />
      <span className="font-mono text-xs tabular-nums">
        {block.start}–{block.end}
      </span>
      <span className="min-w-0 flex-1 truncate text-sm font-medium">{block.title}</span>
      {!block.estimated && (
        <span className="text-muted-foreground shrink-0 text-xs">{t["plan.guessed"]}</span>
      )}
      <Button
        size="icon-sm"
        variant="ghost"
        aria-label={`${t.moveUp}: ${block.title}`}
        disabled={first || busy}
        onClick={() => onStep(-1)}
      >
        <CaretUp />
      </Button>
      <Button
        size="icon-sm"
        variant="ghost"
        aria-label={`${t.moveDown}: ${block.title}`}
        disabled={last || busy}
        onClick={() => onStep(1)}
      >
        <CaretDown />
      </Button>
    </li>
  );
}
