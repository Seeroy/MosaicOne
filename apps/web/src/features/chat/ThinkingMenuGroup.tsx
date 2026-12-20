"use client";

import type { ThinkingLevel } from "@mosaic/api-client";
import {
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
} from "@mosaic/ui/components/ui/dropdown-menu";
import { useTranslations } from "next-intl";
import {
  fromChoice,
  THINKING_ICONS,
  thinkingChoices,
  toChoice,
} from "@/features/ai-settings/thinking.ts";

/** How hard the model of a chat thinks, among the levels its provider offers */
export function ThinkingMenuGroup({
  levels,
  value,
  onChange,
}: {
  levels: readonly ThinkingLevel[];
  value: ThinkingLevel | null;
  onChange: (thinking: ThinkingLevel | null) => void;
}) {
  const t = useTranslations("chats");
  const choices = thinkingChoices(levels, value);
  return (
    <DropdownMenuGroup>
      <DropdownMenuLabel>{t("thinking")}</DropdownMenuLabel>
      <DropdownMenuRadioGroup
        value={toChoice(value)}
        onValueChange={(next) => {
          const picked = choices.find((item) => item === next);
          if (picked) onChange(fromChoice(picked));
        }}
      >
        {choices.map((choice) => {
          const Mark = THINKING_ICONS[choice];
          return (
            <DropdownMenuRadioItem key={choice} value={choice}>
              <Mark weight="duotone" aria-hidden="true" />
              {t(`thinkingValue.${choice}`)}
            </DropdownMenuRadioItem>
          );
        })}
      </DropdownMenuRadioGroup>
    </DropdownMenuGroup>
  );
}
