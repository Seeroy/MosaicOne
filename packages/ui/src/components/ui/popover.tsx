"use client";

import { Popover as PopoverPrimitive } from "@animate-ui/react/primitives/base-ui/popover";
import type { Popover as BasePopover } from "@base-ui/react/popover";
import { usePackageScope } from "@mosaic/ui/lib/package-scope";
import { cn } from "@mosaic/ui/lib/utils";

function Popover(props: BasePopover.Root.Props) {
  return <PopoverPrimitive.Root {...props} />;
}

function PopoverTrigger(props: BasePopover.Trigger.Props) {
  return <PopoverPrimitive.Trigger data-slot="popover-trigger" {...props} />;
}

/** a floating layer anchored to its trigger */
function PopoverContent({
  side = "bottom",
  align = "center",
  sideOffset = 6,
  className,
  ...props
}: BasePopover.Popup.Props & Pick<BasePopover.Positioner.Props, "side" | "align" | "sideOffset">) {
  return (
    <PopoverPrimitive.Portal {...usePackageScope()}>
      <PopoverPrimitive.Positioner
        side={side}
        align={align}
        sideOffset={sideOffset}
        collisionPadding={8}
        className="isolate z-50 outline-none"
      >
        <PopoverPrimitive.Popup
          data-slot="popover-content"
          className={cn(
            "bg-surface-solid text-foreground border-border-strong rounded-card origin-(--transform-origin) border shadow-(--elev-raised) outline-none",
            className,
          )}
          {...props}
        />
      </PopoverPrimitive.Positioner>
    </PopoverPrimitive.Portal>
  );
}

export { Popover, PopoverContent, PopoverTrigger };
