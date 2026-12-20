import type { ReactNode } from "react";
import { cn } from "@mosaic/ui/lib/utils";

// palette names, "core" and unknown ones stay amber
const COLORS: Partial<Record<string, string>> = {
  tasks: "[--tile:var(--tile-tasks)]",
  notes: "[--tile:var(--tile-notes)]",
  reminders: "[--tile:var(--tile-reminders)]",
  car: "[--tile:var(--tile-car)]",
  calendar: "[--tile:var(--tile-calendar)]",
  subscriptions: "[--tile:var(--tile-subscriptions)]",
  "tg-inbox": "[--tile:var(--tile-tg-inbox)]",
  work: "[--tile:var(--tile-work)]",
};

/** The square behind the icon of a module: 28 px, its colour only on the icon and a 16% backing */
export function ModuleTile({
  color,
  className,
  children,
}: {
  color: string;
  className?: string;
  children: ReactNode;
}): ReactNode {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "[--tile:var(--accent-text)] grid size-7 shrink-0 place-items-center rounded-small bg-[color-mix(in_oklab,var(--tile)_16%,transparent)] text-(--tile)",
        COLORS[color],
        className,
      )}
    >
      {children}
    </span>
  );
}
