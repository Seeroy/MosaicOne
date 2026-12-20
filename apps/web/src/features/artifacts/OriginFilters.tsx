"use client";

import { listModuleRegistryOptions } from "@mosaic/api-client";
import { SelectField } from "@mosaic/ui/components/select-field";
import { useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { ALL, FIELD } from "./filter-field";
import { useArtifactOrigins } from "./useArtifacts";

const picked = (value: string): string | null => (value === ALL ? null : value);

/** A filter shows only when there is something to choose */
export function OriginFilters({
  trashed,
  moduleId,
  chatId,
  onModule,
  onChat,
}: {
  trashed: boolean;
  moduleId: string | null;
  chatId: string | null;
  onModule: (moduleId: string | null) => void;
  onChat: (chatId: string | null) => void;
}) {
  const t = useTranslations("artifacts.filters");
  const locale = useLocale();
  const origins = useArtifactOrigins(trashed);
  const registry = useQuery(listModuleRegistryOptions());
  const nameOf = (slug: string): string => {
    const found = registry.data?.modules.find((module) => module.slug === slug);
    // files of a removed module stay, under its slug
    return found ? (locale === "en" ? found.name.en : found.name.ru) : slug;
  };
  const modules = origins.data?.modules ?? [];
  const chats = origins.data?.chats ?? [];

  return (
    <>
      {(modules.length > 0 || moduleId !== null) && (
        <SelectField
          aria-label={t("module")}
          placeholder={t("anyModule")}
          className={FIELD}
          value={moduleId ?? ALL}
          onValueChange={(value) => onModule(picked(value))}
          options={[
            { value: ALL, label: t("anyModule") },
            ...modules.map((slug) => ({ value: slug, label: nameOf(slug) })),
          ]}
        />
      )}
      {(chats.length > 0 || chatId !== null) && (
        <SelectField
          aria-label={t("chat")}
          placeholder={t("anyChat")}
          className={`${FIELD} max-w-60`}
          value={chatId ?? ALL}
          onValueChange={(value) => onChat(picked(value))}
          options={[
            { value: ALL, label: t("anyChat") },
            ...chats.map((chat) => ({
              value: chat.id,
              label: chat.kind === "main" ? t("mainChat") : (chat.title ?? t("untitledChat")),
            })),
          ]}
        />
      )}
    </>
  );
}
