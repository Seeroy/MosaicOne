"use client";

import { Button } from "@mosaic/ui/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@mosaic/ui/components/ui/dropdown-menu";
import { useUiTexts } from "@mosaic/ui/components/ui-texts";
import type { SwipeAction } from "@mosaic/ui/lib/swipe-action";
import { DotsThreeIcon } from "@phosphor-icons/react";

/** The actions of a swipeable row for a keyboard, a mouse and a screen reader */
export function SwipeMenu({ actions }: { actions: readonly SwipeAction[] }) {
  const texts = useUiTexts();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="ghost" size="icon-sm" aria-label={texts.more} />}
      >
        <DotsThreeIcon weight="bold" aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-auto min-w-40">
        {actions.map(({ label, icon: ActionIcon, tone, run }) => (
          <DropdownMenuItem
            key={label}
            variant={tone === "danger" ? "destructive" : "default"}
            onClick={run}
          >
            <ActionIcon weight="duotone" aria-hidden="true" />
            {label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
