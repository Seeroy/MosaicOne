import type { Action, TimelineItem } from "@mosaic/renderer";
import { cn } from "@mosaic/ui/lib/utils";
import type { TimelineLayout } from "./layout.ts";

const DOT = {
  open: "bg-[var(--mnt)]",
  overdue: "bg-[var(--danger)]",
  done: "bg-[var(--success)]",
} as const satisfies Record<NonNullable<TimelineItem["status"]>, string>;

export function TimelinePill({
  pill: { item, column, span, lane },
  press,
}: {
  pill: TimelineLayout["pills"][number];
  press: ((action: Action) => void) | undefined;
}) {
  const status = item.status ?? "open";
  const action = status === "done" ? undefined : item.action;
  const body = (
    <>
      <span className={cn("size-2 shrink-0 rounded-full", DOT[status])} />
      <span className={cn("truncate", status === "done" && "line-through")}>{item.title}</span>
    </>
  );
  const frame =
    "bg-surface-warm border-border flex h-full w-full min-w-0 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium";
  const label = `${item.start}${item.end ? `–${item.end}` : ""} ${item.title}`;
  return (
    <li
      className="min-w-0 px-px"
      style={{ gridColumn: `${column + 1} / span ${span}`, gridRow: lane + 1 }}
    >
      {action && press ? (
        <button
          type="button"
          title={label}
          onClick={() => press(action)}
          className={cn(
            frame,
            "hover:border-border-strong focus-visible:ring-ring cursor-pointer outline-none focus-visible:ring-2",
          )}
        >
          {body}
        </button>
      ) : (
        <span title={label} className={frame}>
          {body}
        </span>
      )}
    </li>
  );
}
