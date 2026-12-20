import { addDays } from "@mosaic/sdk/frontend";
import { CalendarBlank, CheckCircle, Circle, Repeat } from "@phosphor-icons/react";
import type { SharedTask } from "./shared-api.ts";
import { dueLabel, type Strings } from "./strings.ts";

export interface SharedTaskEditor {
  onTick: (task: SharedTask) => void;
  onOpen: (task: SharedTask) => void;
}

/** A task of a shared list; the tick and the title are buttons only where the user may change the list */
export function SharedTaskRow({
  task,
  today,
  t,
  editor,
}: {
  task: SharedTask;
  today: string;
  t: Strings;
  editor?: SharedTaskEditor | undefined;
}) {
  const StateIcon = task.done ? CheckCircle : Circle;
  const icon = (
    <StateIcon
      weight={task.done ? "fill" : "regular"}
      className={`size-[18px] ${task.done ? "text-accent-text" : "text-muted-foreground"}`}
      aria-hidden={editor ? "true" : undefined}
      aria-label={editor ? undefined : task.done ? t.done : t.open}
    />
  );
  const title = (
    <span
      className={`text-sm font-medium break-words ${task.done ? "text-muted-foreground line-through" : ""}`}
    >
      {task.title}
    </span>
  );
  return (
    <li className="flex items-start gap-2.5 px-3 py-2">
      {editor ? (
        <button
          type="button"
          aria-label={task.done ? t.reopen : t.markDone}
          onClick={() => editor.onTick(task)}
          className="focus-visible:ring-ring -m-1 mt-0 rounded-full p-1 outline-none focus-visible:ring-2 pointer-coarse:-m-2 pointer-coarse:p-2"
        >
          {icon}
        </button>
      ) : (
        <span className="mt-0.5 shrink-0">{icon}</span>
      )}
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        {editor ? (
          <button
            type="button"
            onClick={() => editor.onOpen(task)}
            className="focus-visible:ring-ring rounded-small text-left outline-none focus-visible:ring-2"
          >
            {title}
          </button>
        ) : (
          title
        )}
        {(task.dueOn !== null || task.repeat !== null) && (
          <span className="text-muted-foreground flex flex-wrap items-center gap-x-3 text-xs">
            {task.dueOn !== null && (
              <span className="inline-flex items-center gap-1">
                <CalendarBlank aria-hidden="true" className="size-3.5" />
                {dueLabel(task.dueOn, today, addDays(today, 1), t)}
              </span>
            )}
            {task.repeat !== null && <Repeat aria-hidden="true" className="size-3.5" />}
          </span>
        )}
        {task.notes !== "" && (
          <span className="text-muted-foreground text-[13px] break-words whitespace-pre-line">
            {task.notes}
          </span>
        )}
        {task.items.length > 0 && (
          <ul aria-label={t.sharedItems} className="flex flex-col gap-0.5 pl-1">
            {task.items.map((item) => (
              <li
                key={item.id}
                className={`text-[13px] ${item.done ? "text-muted-foreground line-through" : ""}`}
              >
                {item.title}
              </li>
            ))}
          </ul>
        )}
      </div>
    </li>
  );
}
