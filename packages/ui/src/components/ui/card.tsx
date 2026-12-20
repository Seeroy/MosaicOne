import { cn } from "@mosaic/ui/lib/utils";
import type { ComponentProps } from "react";

/** the one card of the app, a solid surface with a soft shadow, rows inside stay flat */
export function Card({
  className,
  variant = "solid",
  ...props
}: ComponentProps<"div"> & {
  /** `warm` is the tall card on top of the main screen, lit from its corner */
  variant?: "solid" | "warm";
}) {
  return (
    <div
      data-slot="card"
      className={cn(
        "relative flex flex-col overflow-hidden rounded-card border border-border text-foreground",
        "bg-surface-solid shadow-(--elev-card)",
        variant === "warm" &&
          "rounded-[28px] bg-[radial-gradient(120%_100%_at_85%_10%,color-mix(in_oklab,var(--accent)_32%,transparent),transparent_70%)]",
        className,
      )}
      {...props}
    />
  );
}

export function CardHeader({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="card-header"
      className={cn("flex flex-col gap-1.5 px-8 pt-8", className)}
      {...props}
    />
  );
}

export function CardTitle({ className, ...props }: ComponentProps<"h1">) {
  return (
    <h1
      data-slot="card-title"
      className={cn("text-[28px] leading-tight font-semibold tracking-tight", className)}
      {...props}
    />
  );
}

export function CardDescription({ className, ...props }: ComponentProps<"p">) {
  return (
    <p
      data-slot="card-description"
      className={cn("text-muted-foreground text-[15px] leading-relaxed", className)}
      {...props}
    />
  );
}

export function CardContent({ className, ...props }: ComponentProps<"div">) {
  return <div data-slot="card-content" className={cn("px-8 py-6", className)} {...props} />;
}

export function CardFooter({ className, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="card-footer"
      className={cn("border-border flex items-center gap-3 border-t px-8 py-4", className)}
      {...props}
    />
  );
}
