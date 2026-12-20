"use client";

import type { AiRole } from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import {
  ArrowCounterClockwise,
  Brain,
  Eye,
  FilePdf,
  Globe,
  type Icon,
  Microphone,
  Wrench,
} from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { ChoiceChip } from "./ChoiceChip";

type Flag = Exclude<keyof AiRole["overrides"], "contextTokens">;

const CAPABILITIES: ReadonlyArray<{ key: Flag; icon: Icon }> = [
  { key: "vision", icon: Eye },
  { key: "search", icon: Globe },
  { key: "pdf", icon: FilePdf },
  { key: "audio", icon: Microphone },
  { key: "tools", icon: Wrench },
  { key: "reasoning", icon: Brain },
];

/** What the model can do: a press corrects what the hub detected, the next one takes the correction back */
export function RoleCapabilities({
  detected,
  overrides,
  onChange,
}: {
  /** undefined while no model is known */
  detected: AiRole["detected"] | undefined;
  overrides: AiRole["overrides"];
  onChange: (overrides: AiRole["overrides"]) => void;
}) {
  const t = useTranslations("aiSettings.roles");
  const corrected = CAPABILITIES.filter(({ key }) => overrides[key] !== null);
  const reset = (): void => {
    const next = { ...overrides };
    for (const { key } of corrected) next[key] = null;
    onChange(next);
  };

  return (
    <div className="flex flex-col gap-2">
      <p className="text-sm leading-none font-medium">{t("capabilities")}</p>
      <div role="group" aria-label={t("capabilities")} className="flex flex-wrap gap-2">
        {CAPABILITIES.map(({ key, icon }) => {
          const own = overrides[key];
          const found = detected?.[key] ?? null;
          return (
            <ChoiceChip
              key={key}
              icon={icon}
              label={t(key)}
              hint={t(own === null ? "byHub" : "byHand")}
              marked={own !== null}
              // the hub gives tools to a model it knows nothing about
              pressed={own ?? found ?? key === "tools"}
              onPress={(on) => onChange({ ...overrides, [key]: on === found ? null : on })}
            />
          );
        })}
      </div>
      <p className="text-muted-foreground text-xs">{t("capabilityHint")}</p>
      {corrected.length > 0 && (
        <Button variant="ghost" size="sm" className="self-start" onClick={reset}>
          <ArrowCounterClockwise weight="bold" aria-hidden="true" />
          {t("resetCapabilities")}
        </Button>
      )}
    </div>
  );
}
