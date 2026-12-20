"use client";

import { SelectField } from "@mosaic/ui/components/select-field";
import { Label } from "@mosaic/ui/components/ui/label";
import { useTranslations } from "next-intl";
import { fromChoice, THINKING_ICONS, type ThinkingChoice, thinkingChoices } from "./thinking.ts";
import { useThinkingLevels } from "./useThinkingLevels.ts";

/** Absent when the provider does not let anyone choose */
export function RoleThinking({
  providerId,
  value,
  onChange,
}: {
  providerId: string;
  value: ThinkingChoice;
  onChange: (value: ThinkingChoice) => void;
}) {
  const t = useTranslations("aiSettings.roles");
  const levels = useThinkingLevels(providerId);
  if (levels.length === 0) return null;
  const choices = thinkingChoices(levels, fromChoice(value));
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor="role-thinking">{t("thinking")}</Label>
      <SelectField
        id="role-thinking"
        value={value}
        onValueChange={(picked) => {
          const level = choices.find((item) => item === picked);
          if (level !== undefined) onChange(level);
        }}
        options={choices.map((level) => ({
          value: level,
          icon: THINKING_ICONS[level],
          label: t(`thinkingValue.${level}`),
        }))}
        className="sm:w-56"
      />
    </div>
  );
}
