import { Icon } from "@mosaic/ui/components/icon";
import { ModuleTile } from "@mosaic/ui/components/module-tile";
import { cn } from "@mosaic/ui/lib/utils";
import type { ReactNode } from "react";

const FRAME = "flex min-h-12 min-w-0 flex-1 items-center gap-3 rounded-control px-2 py-1.5";

/** One record of any module: the tile of its module, its name and one line about it */
export function RecordLine({
  color,
  icon,
  title,
  subtitle,
  faded = false,
  label,
  onOpen,
  trailing,
}: {
  /** the colour of the tile of the module */
  color: string;
  /** a name from the icon set of the UI schema */
  icon: string;
  title: string;
  subtitle?: string | undefined;
  /** done, past or no longer there */
  faded?: boolean;
  /** what pressing the line does, for a screen reader */
  label?: string | undefined;
  /** absent: there is nothing to open */
  onOpen?: (() => void) | undefined;
  /** a button of the line itself, such as unlinking */
  trailing?: ReactNode;
}) {
  const content = (
    <>
      <ModuleTile color={color} className={cn(faded && "opacity-60")}>
        <Icon name={icon} />
      </ModuleTile>
      <span className="flex min-w-0 flex-1 flex-col text-left">
        <span className={cn("truncate text-sm font-medium", faded && "text-muted-foreground")}>
          {title}
        </span>
        {subtitle !== undefined && <span className="text-meta truncate text-xs">{subtitle}</span>}
      </span>
    </>
  );
  return (
    <div className="flex items-center gap-1">
      {onOpen ? (
        <button
          type="button"
          onClick={onOpen}
          {...(label !== undefined && { "aria-label": label })}
          className={cn(
            FRAME,
            "hover:bg-surface-warm focus-visible:ring-ring cursor-pointer transition-colors outline-none focus-visible:ring-2 motion-reduce:transition-none",
          )}
        >
          {content}
        </button>
      ) : (
        <div className={FRAME}>{content}</div>
      )}
      {trailing}
    </div>
  );
}
