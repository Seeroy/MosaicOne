"use client";

import { Tabs as TabsPrimitive } from "@animate-ui/react/primitives/base-ui/tabs";
import type { Tabs as BaseTabs } from "@base-ui/react/tabs";
import { useColorScheme } from "@mosaic/ui/lib/useColorScheme";
import { cn } from "@mosaic/ui/lib/utils";
import type { Icon } from "@phosphor-icons/react";
import type { ReactNode } from "react";

/** The look of the row and of a tab, for tabs that are links */
export const TAB_LIST_LOOK =
  "bg-surface-warm border-border rounded-control inline-flex w-fit max-w-full shrink-0 items-center gap-0.5 overflow-x-auto border p-0.5";

export const TAB_LOOK = cn(
  "text-muted-foreground hover:text-foreground inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-[12px] px-3 text-[13px] font-medium whitespace-nowrap transition-colors outline-none motion-reduce:transition-none",
  "focus-visible:ring-ring pointer-coarse:h-10 focus-visible:ring-2",
  "data-active:bg-surface-solid data-active:text-foreground data-active:shadow-sm",
);

export function Tabs({ className, ...props }: BaseTabs.Root.Props) {
  return (
    <TabsPrimitive.Root
      data-slot="tabs"
      className={cn("flex flex-col gap-3", className)}
      {...props}
    />
  );
}

/** A row of tabs in a capsule sized to its content; the active one is a white chip with a shadow */
export function TabsList({ className, ...props }: BaseTabs.List.Props) {
  const scheme = useColorScheme();
  return (
    <TabsPrimitive.List
      // the chip keeps the colour it read once, so a new light or dark look draws it again
      key={scheme}
      data-slot="tabs-list"
      className={cn(TAB_LIST_LOOK, className)}
      {...props}
    />
  );
}

/** `icon` is required on purpose: every tab of the app carries one (roadmap, design pass) */
export function TabsTrigger({
  icon: IconComponent,
  children,
  className,
  ...props
}: BaseTabs.Tab.Props & { icon: Icon; children: ReactNode }) {
  return (
    <TabsPrimitive.Tab data-slot="tabs-trigger" className={cn(TAB_LOOK, className)} {...props}>
      <IconComponent weight="duotone" className="size-4 shrink-0" aria-hidden="true" />
      {children}
    </TabsPrimitive.Tab>
  );
}

export function TabsContent({ className, ...props }: BaseTabs.Panel.Props) {
  return (
    <TabsPrimitive.Panel
      data-slot="tabs-content"
      className={cn("outline-none", className)}
      {...props}
    />
  );
}
