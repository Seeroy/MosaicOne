"use client";

import { SelectField } from "@mosaic/ui/components/select-field";
import { Label } from "@mosaic/ui/components/ui/label";
import { Plugs } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";

import { byGroup, type KindView } from "./kinds";

// kinds that have a hint before anything is connected
const HINTED_KINDS = [
  "anthropic",
  "anthropic-compatible",
  "gemini",
  "ollama",
  "yandex",
  "vsegpt",
  "cloudru",
  "proxyapi",
] as const;

export function KindPicker({
  kinds,
  kind,
  onChange,
}: {
  kinds: readonly KindView[];
  kind: KindView | undefined;
  onChange: (kind: string) => void;
}) {
  const t = useTranslations("aiSettings.providers");
  const hinted = HINTED_KINDS.find((id) => id === kind?.kind);
  return (
    <div className="flex flex-col gap-1.5">
      <Label htmlFor="provider-kind">{t("kind")}</Label>
      <SelectField
        id="provider-kind"
        icon={Plugs}
        value={kind?.kind ?? null}
        onValueChange={onChange}
        options={byGroup(kinds).map((item) => ({
          value: item.kind,
          label: item.label,
          group: t(`groups.${item.group}`),
          ...(item.source === "core" ? {} : { hint: t("fromModule", { slug: item.source }) }),
        }))}
      />
      {hinted && <p className="text-muted-foreground text-xs">{t(`kindHints.${hinted}`)}</p>}
      {kind?.keysUrl && (
        <a
          href={kind.keysUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="text-accent-text self-start text-xs hover:underline"
        >
          {t("getKey")}
        </a>
      )}
    </div>
  );
}
