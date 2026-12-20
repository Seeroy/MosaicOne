"use client";

import { Button } from "@mosaic/ui/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@mosaic/ui/components/ui/dropdown-menu";
import { BENTO_MAX_HEIGHT, type BentoSize } from "@mosaic/ui/lib/bento";
import { ArrowDown, ArrowUp, DotsThree, PencilSimple } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";

const upTo = (last: number): number[] => Array.from({ length: last }, (_, index) => index + 1);

/** Arranging without drag and drop */
export function WidgetMenu({
  name,
  size,
  columns,
  first,
  last,
  onStep,
  onResize,
  onChange,
}: {
  name: string;
  size: BentoSize;
  columns: number;
  first: boolean;
  last: boolean;
  onStep: (by: -1 | 1) => void;
  onResize: (size: BentoSize) => void;
  /** only the owner's own widgets have a name and settings */
  onChange?: (() => void) | undefined;
}) {
  const t = useTranslations("home.widgets");
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            className="pointer-coarse:size-11"
            aria-label={t("arrange", { name })}
          />
        }
      >
        <DotsThree weight="bold" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        {onChange && (
          <>
            <DropdownMenuItem onClick={onChange}>
              <PencilSimple weight="bold" />
              {t("change")}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
          </>
        )}
        <DropdownMenuItem disabled={first} onClick={() => onStep(-1)}>
          <ArrowUp weight="bold" />
          {t("earlier")}
        </DropdownMenuItem>
        <DropdownMenuItem disabled={last} onClick={() => onStep(1)}>
          <ArrowDown weight="bold" />
          {t("later")}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuLabel>{t("width")}</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            value={Math.min(size.w, columns)}
            onValueChange={(w: number) => onResize({ ...size, w })}
          >
            {upTo(columns).map((w) => (
              <DropdownMenuRadioItem key={w} value={w}>
                {t("columns", { n: w, of: columns })}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuLabel>{t("height")}</DropdownMenuLabel>
          <DropdownMenuRadioGroup
            value={size.h}
            onValueChange={(h: number) => onResize({ ...size, h })}
          >
            {[0, ...upTo(BENTO_MAX_HEIGHT)].map((h) => (
              <DropdownMenuRadioItem key={h} value={h}>
                {h === 0 ? t("byContent") : t("rows", { n: h })}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
