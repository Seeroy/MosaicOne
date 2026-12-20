"use client";

import type { AskSettings } from "@mosaic/api-client";
import { SettingLine } from "@mosaic/ui/components/setting-line";
import { PuzzlePiece, SquaresFour } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useLanguage } from "@/shared/i18n/useLanguage";
import { ChoiceChip } from "./ChoiceChip";

export function AskModules({
  modules,
  muted,
  onMuted,
}: {
  modules: AskSettings["modules"];
  muted: readonly string[];
  onMuted: (muted: string[]) => void;
}) {
  const t = useTranslations("askSettings");
  const locale = useLanguage();
  if (modules.length === 0) return null;
  return (
    <SettingLine icon={SquaresFour} title={t("modules")}>
      <div role="group" aria-label={t("modules")} className="flex flex-wrap gap-1.5">
        {modules.map((module) => (
          <ChoiceChip
            key={module.slug}
            icon={PuzzlePiece}
            label={module.name[locale]}
            pressed={!muted.includes(module.slug)}
            onPress={(on) =>
              onMuted(on ? muted.filter((slug) => slug !== module.slug) : [...muted, module.slug])
            }
          />
        ))}
      </div>
    </SettingLine>
  );
}
