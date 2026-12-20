import { Button } from "@mosaic/ui/components/ui/button";
import { Tooltip } from "@mosaic/ui/components/ui/tooltip";
import { ArrowCounterClockwise, CheckCircle, Trash } from "@phosphor-icons/react";
import type { Strings } from "./strings.ts";
import type { TaskCard } from "./tasks-api.ts";

export function TaskActions({
  task,
  t,
  onDelete,
  onToggle,
}: {
  task: TaskCard;
  t: Strings;
  onDelete: () => void;
  onToggle: () => void;
}) {
  const toggleLabel = task.done ? t.reopen : t.markDone;
  return (
    <>
      <Tooltip content={t.delete}>
        <Button variant="ghost" size="icon" aria-label={t.delete} onClick={onDelete}>
          <Trash />
        </Button>
      </Tooltip>
      <Tooltip content={toggleLabel}>
        <Button variant="ghost" size="icon" aria-label={toggleLabel} onClick={onToggle}>
          {task.done ? <ArrowCounterClockwise /> : <CheckCircle />}
        </Button>
      </Tooltip>
    </>
  );
}
