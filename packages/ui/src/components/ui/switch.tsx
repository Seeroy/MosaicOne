"use client";

import { Switch as SwitchPrimitive } from "@animate-ui/react/primitives/base-ui/switch";
import type { Switch as BaseSwitch } from "@base-ui/react/switch";
import { cn } from "@mosaic/ui/lib/utils";

/** On/off toggle, amber when on; the invisible ring around the track widens the touch target */
export function Switch({ className, ...props }: BaseSwitch.Root.Props) {
  return (
    <SwitchPrimitive.Root
      data-slot="switch"
      className={cn(
        "bg-track data-checked:bg-primary border-border relative inline-flex h-6 w-10 shrink-0 cursor-pointer items-center rounded-full border p-0.5 transition-colors outline-none motion-reduce:transition-none",
        "focus-visible:ring-ring focus-visible:ring-offset-background focus-visible:ring-2 focus-visible:ring-offset-1",
        "after:absolute after:-inset-2 after:content-[''] data-disabled:cursor-not-allowed data-disabled:opacity-50",
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb
        data-slot="switch-thumb"
        className="bg-surface-solid pointer-events-none block size-4.5 rounded-full shadow-sm data-checked:translate-x-4"
      />
    </SwitchPrimitive.Root>
  );
}
