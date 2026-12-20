import type { SwipeAction } from "@mosaic/ui/lib/swipe-action";
import { cn } from "@mosaic/ui/lib/utils";

const TONES: Record<SwipeAction["tone"], string> = {
  success: "[--tone:var(--success)]",
  mnt: "[--tone:var(--mnt)]",
  warn: "[--tone:var(--warn)]",
  danger: "[--tone:var(--danger)]",
};

/** What a pulled row uncovers on one of its sides */
export function SwipeBackdrop({ action, side }: { action: SwipeAction; side: "start" | "end" }) {
  const { icon: ActionIcon } = action;
  return (
    <span
      aria-hidden="true"
      className={cn(
        "absolute inset-0 flex items-center gap-2 bg-[color-mix(in_oklab,var(--tone)_16%,var(--surface-solid))] px-5 text-[13px] font-medium text-(--tone)",
        side === "end" && "flex-row-reverse",
        TONES[action.tone],
      )}
    >
      <ActionIcon weight="duotone" className="size-5" />
      {action.label}
    </span>
  );
}
