"use client";

import type { PackagedTheme, ThemeTokens } from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import { Card } from "@mosaic/ui/components/ui/card";
import { Plus } from "@phosphor-icons/react";
import { useLocale, useTranslations } from "next-intl";
import { ThemePreview } from "./ThemePreview";

/** A package theme can be applied only after it is copied to the owner's themes */
export function PackagedThemes({
  themes,
  adding,
  onAdd,
}: {
  themes: PackagedTheme[];
  adding: boolean;
  onAdd: (name: string, tokens: ThemeTokens) => void;
}) {
  const t = useTranslations("appearance");
  const locale = useLocale();
  if (themes.length === 0) return null;
  return (
    <section aria-labelledby="packaged-themes" className="flex flex-col gap-3">
      <h2 id="packaged-themes" className="text-[15px] font-semibold">
        {t("packaged")}
      </h2>
      <ul className="grid gap-3 sm:grid-cols-2">
        {themes.map((theme) => {
          const name = locale === "en" ? theme.name.en : theme.name.ru;
          return (
            <li key={`${theme.module}.${theme.id}`} className="flex">
              <Card className="min-w-0 flex-1 gap-3 overflow-hidden p-0">
                <div className="grid grid-cols-2">
                  <ThemePreview tokens={theme.tokens} mode="dark" />
                  <ThemePreview tokens={theme.tokens} mode="light" />
                </div>
                <div className="flex items-center gap-2 px-4 pb-4">
                  <h3 className="min-w-0 flex-1 truncate text-[15px] font-semibold">{name}</h3>
                  <Button size="sm" loading={adding} onClick={() => onAdd(name, theme.tokens)}>
                    <Plus weight="bold" aria-hidden="true" />
                    {t("add")}
                  </Button>
                </div>
              </Card>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
