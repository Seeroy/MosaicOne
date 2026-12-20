"use client";

import { Toggle as TogglePrimitive } from "@animate-ui/react/primitives/base-ui/toggle";
import { ToggleGroup as ToggleGroupPrimitive } from "@animate-ui/react/primitives/base-ui/toggle-group";
import type { Toggle as BaseToggle } from "@base-ui/react/toggle";
import type { ToggleGroup as BaseToggleGroup } from "@base-ui/react/toggle-group";
import { useColorScheme } from "@mosaic/ui/lib/useColorScheme";
import { cn } from "@mosaic/ui/lib/utils";

/** A button that stays pressed; brings no look of its own, pair it with `buttonVariants` */
export function Toggle<Value extends string>({
  type = "button",
  ...props
}: BaseToggle.Props<Value>) {
  return <TogglePrimitive<Value> data-slot="toggle" type={type} {...props} />;
}

/** a pill that is on or off, alone or inside a `ToggleGroup` */
export function ToggleChip<Value extends string>({ className, ...props }: BaseToggle.Props<Value>) {
  return (
    <Toggle<Value>
      className={cn(
        "bg-surface-warm text-muted-foreground hover:text-foreground focus-visible:ring-ring relative inline-flex h-6 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-transparent px-2.5 text-xs outline-none transition-colors focus-visible:ring-2 motion-reduce:transition-none pointer-coarse:h-9",
        "data-pressed:bg-accent-soft data-pressed:text-accent-text data-pressed:border-primary/50 data-pressed:font-medium",
        "disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}

/** A row of toggles; the mark of the pressed one glides to the next */
export function ToggleGroup<Value extends string>({
  className,
  ...props
}: BaseToggleGroup.Props<Value>) {
  const scheme = useColorScheme();
  return (
    <ToggleGroupPrimitive<Value>
      // the gliding mark keeps the colour it read once, so a new light or dark look draws it again
      key={scheme}
      data-slot="toggle-group"
      className={cn("flex flex-wrap gap-1.5", className)}
      {...props}
    />
  );
}
