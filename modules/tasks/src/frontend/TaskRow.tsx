import { addDays } from "@mosaic/sdk/frontend";
import { CalendarBlank, Clock, FolderSimple, ListChecks, Repeat } from "@phosphor-icons/react";
import { Checkbox } from "@mosaic/ui/components/ui/checkbox";
import type { ReactNode } from "react";
import { dueLabel, priorityName, type Strings } from "./strings.ts";
import { type Task } from "./tasks-api.ts";

const PRIORITY_DOT: Record<number, string> = {
  1: "bg-muted-foreground",
  2: "bg-accent-text",
  3: "bg-danger",
};

/** One task of a list or a card of the board: the tick completes it, the rest opens it */
export function TaskRow({
  task,
  today,
  t,
  onToggle,
  onOpen,
  extra,
}: {
  task: Task;
  today: string;
  t: Strings;
  onToggle: () => void;
  onOpen: () => void;
  /** more marks after the usual ones */
  extra?: ReactNode;
}) {
  const overdue = !task.done && task.dueOn !== null && task.dueOn < today;
  return (
    <div className="flex min-w-0 flex-1 items-start gap-2.5">
      <Checkbox
        checked={task.done}
        onCheckedChange={onToggle}
        aria-label={`${task.done ? t.reopen : t.markDone}: ${task.title}`}
        className="mt-2.5 size-[18px] rounded-full"
      />
      <button
        type="button"
        data-grow={`task-${task.id}`}
        onClick={onOpen}
        className="focus-visible:ring-ring hover:bg-surface-warm rounded-control flex min-w-0 flex-1 flex-col gap-1 px-2 py-1.5 text-left outline-none transition-colors focus-visible:ring-2 motion-reduce:transition-none"
      >
        <span
          className={`flex items-center gap-1.5 text-sm font-medium ${task.done ? "text-muted-foreground line-through" : ""}`}
        >
          {PRIORITY_DOT[task.priority] && (
            <span
              role="img"
              aria-label={`${t.priorityLabel}: ${priorityName(task.priority, t)}`}
              className={`size-1.5 shrink-0 rounded-full ${PRIORITY_DOT[task.priority]}`}
            />
          )}
          <span className="min-w-0 break-words">{task.title}</span>
        </span>
        <span className="text-muted-foreground flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs">
          {task.dueOn !== null && (
            <span className={`inline-flex items-center gap-1 ${overdue ? "text-danger" : ""}`}>
              <CalendarBlank weight="duotone" aria-hidden="true" />
              {overdue ? `${t.overdue} · ` : ""}
              {dueLabel(task.dueOn, today, addDays(today, 1), t)}
            </span>
          )}
          {task.repeatText !== null && (
            <span className="inline-flex items-center gap-1">
              <Repeat weight="duotone" aria-hidden="true" />
              {task.repeatText}
            </span>
          )}
          {task.checklist.total > 0 && (
            <span className="inline-flex items-center gap-1 font-mono">
              <ListChecks weight="duotone" aria-hidden="true" />
              {task.checklist.done}/{task.checklist.total}
            </span>
          )}
          {task.estimateMinutes !== null && (
            <span className="inline-flex items-center gap-1 font-mono">
              <Clock weight="duotone" aria-hidden="true" />
              {task.estimateMinutes} {t.minutes}
            </span>
          )}
          {task.listName !== null && (
            <span className="inline-flex items-center gap-1">
              <FolderSimple weight="duotone" aria-hidden="true" />
              {task.listName}
            </span>
          )}
          {extra}
        </span>
      </button>
    </div>
  );
}
