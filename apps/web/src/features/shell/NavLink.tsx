import { cn } from "@mosaic/ui/lib/utils";
import Link from "next/link";
import type { ReactNode } from "react";
import { PAGE_LINK } from "@/shared/navigation/transitions";
import type { NavEntry } from "./nav.ts";

export const rowClass = (active: boolean): string =>
  cn(
    "flex h-8.5 shrink-0 items-center gap-3 rounded-control px-2.5 text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring",
    active
      ? // the bar at the edge keeps the current row apart from a hovered one in both themes
        "bg-accent-soft text-foreground font-medium [&>svg]:text-accent-text before:bg-primary relative before:absolute before:inset-y-2 before:left-0 before:w-[3px] before:rounded-r-full"
      : "text-muted-foreground hover:bg-surface-warm hover:text-foreground",
  );

export function NavLink({
  href,
  active,
  title,
  tour,
  className,
  onClick,
  children,
}: {
  href: NavEntry["href"] | "/settings/modules" | `/m/${string}`;
  active: boolean;
  /** names the row when only its icon is drawn */
  title?: string | undefined;
  /** the names the tour of the hub finds the row by */
  tour?: string | undefined;
  className?: string | undefined;
  onClick?: (() => void) | undefined;
  children: ReactNode;
}) {
  return (
    <Link
      href={href}
      transitionTypes={PAGE_LINK}
      aria-current={active ? "page" : undefined}
      data-tour={tour}
      {...(title !== undefined && { title })}
      {...(onClick && { onClick })}
      className={cn(
        rowClass(active),
        "relative",
        title !== undefined && "justify-center px-0",
        className,
      )}
    >
      {children}
    </Link>
  );
}
