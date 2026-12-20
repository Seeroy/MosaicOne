"use client";

import { cn } from "@mosaic/ui/lib/utils";
import { useTranslations } from "next-intl";
import { useId } from "react";
import { MODE_ICON, MODES, type ChatMode } from "./chat-modes.ts";
import { Radio, RadioGroup } from "@mosaic/ui/components/ui/radio-group";

export function ModeChoice({
  value,
  onChange,
}: {
  value: ChatMode;
  onChange: (value: ChatMode) => void;
}) {
  const t = useTranslations("chats");
  const id = useId();
  return (
    <RadioGroup<ChatMode> aria-label={t("modeLabel")} value={value} onValueChange={onChange}>
      {MODES.map((mode) => {
        const Icon = MODE_ICON[mode];
        const checked = mode === value;
        return (
          <label
            key={mode}
            className={cn(
              "border-border flex cursor-pointer items-start gap-3 rounded-control border p-3 transition-colors",
              checked ? "bg-accent-soft border-primary/50" : "hover:bg-surface-warm",
            )}
          >
            <Icon
              weight="duotone"
              className={cn("mt-0.5 size-5 shrink-0", checked && "text-accent-text")}
              aria-hidden="true"
            />
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span id={`${id}-${mode}`} className="text-sm font-medium">
                {t(`mode.${mode}.name`)}
              </span>
              <span className="text-muted-foreground text-[13px]">{t(`mode.${mode}.hint`)}</span>
            </span>
            <Radio<ChatMode> value={mode} aria-labelledby={`${id}-${mode}`} className="mt-0.5" />
          </label>
        );
      })}
    </RadioGroup>
  );
}
