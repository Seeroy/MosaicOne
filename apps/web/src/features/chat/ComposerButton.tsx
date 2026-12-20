import { Button } from "@mosaic/ui/components/ui/button";
import { cn } from "@mosaic/ui/lib/utils";
import type { ComponentProps } from "react";

/** A round icon button of the composer, named for both the pointer and the screen reader */
export function ComposerButton({
  label,
  variant = "ghost",
  className,
  ...props
}: { label: string } & Omit<ComponentProps<typeof Button>, "size" | "aria-label" | "title">) {
  return (
    <Button
      variant={variant}
      size="icon"
      aria-label={label}
      title={label}
      className={cn("size-10 rounded-full pointer-coarse:size-10", className)}
      {...props}
    />
  );
}
