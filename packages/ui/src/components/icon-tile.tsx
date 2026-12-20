import { SERIES_TONE, type SeriesTone } from "@mosaic/ui/lib/series";
import { cn } from "@mosaic/ui/lib/utils";
import type { Icon } from "@phosphor-icons/react";

export type TileTone = SeriesTone | "accent" | "muted" | "success" | "warn" | "danger";

const NAMED: Record<Exclude<TileTone, SeriesTone>, string> = {
  accent: "[--tone:var(--accent-text)]",
  muted: "[--tone:var(--muted)]",
  success: "[--tone:var(--success)]",
  warn: "[--tone:var(--warn)]",
  danger: "[--tone:var(--danger)]",
};

const SIZES = {
  md: "size-9 rounded-[11px] [&>svg]:size-[19px]",
  lg: "size-12 rounded-[15px] [&>svg]:size-6",
};

/** an icon on a square tinted with the colour of its category; `round` marks a node of a timeline */
export function IconTile({
  icon: IconComponent,
  tone = "accent",
  size = "md",
  round = false,
  className,
}: {
  icon: Icon;
  tone?: TileTone;
  size?: keyof typeof SIZES;
  round?: boolean;
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "bg-(--tone)/15 grid shrink-0 place-items-center text-(--tone)",
        typeof tone === "number" ? SERIES_TONE[tone] : NAMED[tone],
        SIZES[size],
        round && "rounded-full",
        className,
      )}
    >
      <IconComponent weight="fill" />
    </span>
  );
}
