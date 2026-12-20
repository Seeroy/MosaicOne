import { cn } from "@mosaic/ui/lib/utils";
import type { ReactNode } from "react";

/** A screen of the right-hand part of the app: it scrolls by itself and every screen is the same width */
export function Page({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div data-under-tabbar className="h-full overflow-y-auto">
      <div className={cn("mx-auto flex w-full max-w-[1080px] flex-col gap-6 px-5 py-8", className)}>
        {children}
      </div>
    </div>
  );
}

/** The one heading of a screen: its name, a line about it and the actions of the whole screen on the right */
export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="flex flex-wrap items-end gap-3">
      <div className="flex min-w-0 flex-1 basis-60 flex-col gap-1">
        <h1 className="text-[28px] leading-tight font-semibold tracking-tight">{title}</h1>
        {subtitle && <p className="text-muted-foreground max-w-prose text-[15px]">{subtitle}</p>}
      </div>
      {actions}
    </header>
  );
}
