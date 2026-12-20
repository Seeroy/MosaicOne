import { CaretRight, type Icon } from "@phosphor-icons/react";
import { cn } from "@mosaic/ui/lib/utils";
import type { Route } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { PAGE_LINK } from "@/shared/navigation/transitions";
import { HotCount } from "@/features/shell/HotCount";

/** A sub-section is indented under its module */
export function MiniAppRow({
  href,
  label,
  icon: Glyph,
  nested = false,
  count = 0,
  mark,
}: {
  href: Route | `/m/${string}`;
  label: string;
  icon: Icon;
  nested?: boolean;
  count?: number;
  mark?: ReactNode;
}) {
  return (
    <Link
      href={href}
      transitionTypes={PAGE_LINK}
      className={cn(
        "hover:bg-surface-warm flex h-12 items-center gap-3 rounded-control px-3 text-[15px] outline-none focus-visible:ring-2 focus-visible:ring-ring",
        nested && "pl-11 text-sm",
      )}
    >
      <Glyph
        weight="duotone"
        className={cn("text-accent-text", nested ? "size-4" : "size-5")}
        aria-hidden="true"
      />
      <span className="min-w-0 flex-1 truncate">{label}</span>
      <HotCount count={count} />
      {mark}
      <CaretRight className="text-muted-foreground size-4" aria-hidden="true" />
    </Link>
  );
}
