"use client";

import {
  type AiModelOption,
  listAiModelsOptions,
  listAiProviderKindsOptions,
  listAiProvidersOptions,
} from "@mosaic/api-client";
import { ModelCombobox } from "@mosaic/ui/components/model-combobox";
import type { ModelGroup, ModelValue } from "@mosaic/ui/lib/model-options";
import { useQueries, useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import type { RoleKey } from "./roles.ts";

// the server caches and renews the lists, no need to ask often
const STALE_MS = 5 * 60 * 1000;

// for voice, transcription models go before ones that only hear
const rankFor = (role: RoleKey, model: AiModelOption): number =>
  Number(model.fits.includes(role)) + Number(role === "voice" && model.stt);

function useModelGroups(role: RoleKey): ModelGroup[] {
  const providers = useQuery(listAiProvidersOptions());
  const kinds = useQuery(listAiProviderKindsOptions());
  const unserved = new Set(
    (kinds.data?.kinds ?? [])
      .filter((kind) => kind.unservedRoles.includes(role))
      .map((kind) => kind.kind),
  );
  const usable = (providers.data?.providers ?? []).filter(
    (provider) => provider.available && !unserved.has(provider.kind),
  );
  const lists = useQueries({
    queries: usable.map((provider) => ({
      ...listAiModelsOptions({ path: { id: provider.id } }),
      staleTime: STALE_MS,
      retry: false,
    })),
  });
  return usable.map((provider, index) => ({
    providerId: provider.id,
    label: provider.name,
    // a connection that never sent a list still takes an id typed by hand
    models: (lists[index]?.data?.models ?? [])
      .toSorted((a, b) => rankFor(role, b) - rankFor(role, a))
      .map((model) => ({
        id: model.id,
        vision: model.vision,
        webSearch: model.search,
        reasoning: model.reasoning,
        fit: model.fits.includes(role),
      })),
  }));
}

export function ModelPicker({
  value,
  onChange,
  noneLabel,
  id,
  disabled,
  size,
  placeholder,
  className,
  "aria-label": ariaLabel,
  role = "chat",
}: {
  value: ModelValue | null;
  onChange: (value: ModelValue | null) => void;
  noneLabel?: string | undefined;
  id?: string | undefined;
  disabled?: boolean | undefined;
  size?: "default" | "sm";
  /** shown when nothing is chosen and "Choose a model" does not fit */
  placeholder?: string | undefined;
  className?: string | undefined;
  "aria-label"?: string | undefined;
  /** models made for this purpose are listed first */
  role?: RoleKey;
}) {
  const t = useTranslations("modelPicker");
  const groups = useModelGroups(role);
  return (
    <ModelCombobox
      groups={groups}
      value={value}
      onChange={onChange}
      noneLabel={noneLabel}
      id={id}
      disabled={disabled}
      {...(size && { size })}
      className={className}
      aria-label={ariaLabel}
      labels={{
        placeholder: placeholder ?? t("placeholder"),
        search: t("search"),
        empty: t("empty"),
        custom: (query) => t("custom", { query }),
        vision: t("vision"),
        webSearch: t("webSearch"),
        reasoning: t("reasoning"),
      }}
    />
  );
}
