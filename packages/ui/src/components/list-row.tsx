import { cn } from "@mosaic/ui/lib/utils";
import { CaretRight } from "@phosphor-icons/react";
import type { ReactNode } from "react";

const ROW = "flex min-h-13 w-full min-w-0 items-center gap-3 px-4 py-3 text-left";

/** a row of a `ListCard`: what leads, a name with a line under it and what stands at the end */
export function ListRow({
  lead,
  title,
  note,
  end,
  chevron = false,
  danger = false,
  wrap = false,
  onClick,
  children,
}: {
  lead?: ReactNode;
  title: ReactNode;
  note?: ReactNode;
  end?: ReactNode;
  chevron?: boolean;
  danger?: boolean;
  /** a long title takes the lines it needs instead of being cut */
  wrap?: boolean;
  onClick?: (() => void) | undefined;
  /** what runs under the whole row, such as a progress bar */
  children?: ReactNode;
}) {
  const body = (
    <>
      {lead}
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span
          className={cn(
            "text-[15px] leading-snug font-medium",
            !wrap && "truncate",
            danger && "text-danger",
          )}
        >
          {title}
        </span>
        {note !== undefined && (
          <span className={cn("text-muted-foreground text-[13px]", !wrap && "truncate")}>
            {note}
          </span>
        )}
      </span>
      {end !== undefined && (
        <span className="flex shrink-0 items-center gap-2 text-right text-sm font-medium tabular-nums">
          {end}
        </span>
      )}
      {chevron && <CaretRight className="text-meta size-4 shrink-0" aria-hidden="true" />}
      {children !== undefined && <span className="block w-full">{children}</span>}
    </>
  );
  const shape = cn(ROW, children !== undefined && "flex-wrap gap-y-2.5");
  if (!onClick) return <div className={shape}>{body}</div>;
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        shape,
        "hover:bg-track focus-visible:ring-ring cursor-pointer outline-none focus-visible:ring-2 focus-visible:ring-inset",
      )}
    >
      {body}
    </button>
  );
}
