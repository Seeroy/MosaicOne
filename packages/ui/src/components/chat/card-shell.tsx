import { cn } from "@mosaic/ui/lib/utils";
import type { ReactNode } from "react";

/** a dashed amber border while the card waits */
export function CardShell({
  overline,
  tone = "accent",
  children,
}: {
  overline: string;
  tone?: "accent" | "danger";
  children: ReactNode;
}) {
  return (
    <section
      className={cn(
        "flex flex-col gap-3 rounded-control border border-dashed p-4",
        tone === "accent"
          ? "border-primary bg-accent-soft"
          : "border-danger bg-[color-mix(in_oklab,var(--danger)_8%,transparent)]",
      )}
    >
      <p
        className={cn(
          "text-xs font-semibold",
          tone === "accent" ? "text-accent-text" : "text-danger",
        )}
      >
        {overline}
      </p>
      {children}
    </section>
  );
}
