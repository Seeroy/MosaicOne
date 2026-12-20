import { cn } from "@mosaic/ui/lib/utils";
import { type Icon, Info, Warning } from "@phosphor-icons/react";
import type { ReactNode } from "react";

/** a line of advice or of caution set apart from what is around it */
export function NoteBox({
  tone = "info",
  icon,
  children,
  className,
}: {
  tone?: "info" | "warn";
  icon?: Icon;
  children: ReactNode;
  className?: string;
}) {
  const IconComponent = icon ?? (tone === "warn" ? Warning : Info);
  return (
    <div
      role="status"
      className={cn(
        "rounded-control flex shrink-0 gap-3 px-4 py-3 text-[13.5px] leading-snug",
        tone === "warn" ? "bg-warn/12" : "bg-accent-soft",
        className,
      )}
    >
      <IconComponent
        weight="fill"
        className={cn(
          "mt-px size-[18px] shrink-0",
          tone === "warn" ? "text-warn" : "text-accent-text",
        )}
        aria-hidden="true"
      />
      <span className="min-w-0">{children}</span>
    </div>
  );
}
