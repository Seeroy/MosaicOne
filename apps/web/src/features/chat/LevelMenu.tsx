"use client";

import { CaretDown } from "@phosphor-icons/react";
import type { ConfirmationLevel } from "@mosaic/api-client";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@mosaic/ui/components/ui/dropdown-menu";
import { cn } from "@mosaic/ui/lib/utils";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { AutoPlusDialog } from "./AutoPlusDialog";
import { LEVEL_ICON, LEVEL_TONE, LEVELS } from "./confirmation-levels.ts";

/** Switching to "Auto+" asks for confirmation */
export function LevelMenu({
  level,
  title,
  onChange,
}: {
  level: ConfirmationLevel;
  /** what the level belongs to */
  title: string;
  onChange: (level: ConfirmationLevel) => void;
}) {
  const t = useTranslations("chat.confirmationLevel");
  const [warning, setWarning] = useState(false);
  const Mark = LEVEL_ICON[level];

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label={t("label", { level: t(`levels.${level}.name`) })}
          className={cn(
            "focus-visible:ring-ring flex shrink-0 cursor-pointer items-center gap-1.5 rounded-full px-2.5 py-1 text-xs outline-none focus-visible:ring-2 pointer-coarse:py-2",
            LEVEL_TONE[level],
          )}
        >
          <Mark weight="duotone" className="size-3.5" aria-hidden="true" />
          {t(`levels.${level}.name`)}
          <CaretDown weight="bold" className="size-2.5" aria-hidden="true" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" side="top" className="w-72">
          <DropdownMenuGroup>
            <DropdownMenuLabel>{title}</DropdownMenuLabel>
            <DropdownMenuRadioGroup
              value={level}
              onValueChange={(value) => {
                const picked = LEVELS.find((item) => item === value);
                if (!picked || picked === level) return;
                if (picked === "auto_plus") setWarning(true);
                else onChange(picked);
              }}
            >
              {LEVELS.map((item) => {
                const ItemMark = LEVEL_ICON[item];
                return (
                  <DropdownMenuRadioItem key={item} value={item} className="items-start py-1.5">
                    <ItemMark weight="duotone" className="mt-0.5" aria-hidden="true" />
                    <span className="flex flex-col">
                      <span>{t(`levels.${item}.name`)}</span>
                      <span className="text-muted-foreground text-xs">
                        {t(`levels.${item}.hint`)}
                      </span>
                    </span>
                  </DropdownMenuRadioItem>
                );
              })}
            </DropdownMenuRadioGroup>
          </DropdownMenuGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      <AutoPlusDialog
        open={warning}
        onClose={() => setWarning(false)}
        onEnable={() => {
          setWarning(false);
          onChange("auto_plus");
        }}
      />
    </>
  );
}
