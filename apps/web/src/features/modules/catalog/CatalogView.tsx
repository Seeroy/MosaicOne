"use client";

import {
  type CatalogModule,
  checkModuleCatalogMutation,
  getModuleCatalogQueryKey,
  getUpdatesQueryKey,
  type ModuleCatalog,
} from "@mosaic/api-client";
import { NoteBox } from "@mosaic/ui/components/note-box";
import { SearchField } from "@mosaic/ui/components/search-field";
import { Button } from "@mosaic/ui/components/ui/button";
import { ArrowClockwise, Storefront } from "@phosphor-icons/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { QUIET_SUCCESS } from "@/shared/api/mutation-feedback";
import { useLanguage } from "@/shared/i18n/useLanguage";
import { CatalogCard } from "./CatalogCard";
import { CatalogDialog } from "./CatalogDialog";

const ORDER = ["update", "new", "incompatible", "current"] as const satisfies ReadonlyArray<
  CatalogModule["state"]
>;

/** The modules of the catalog: what can be updated first, then what can be installed */
export function CatalogView({
  catalog,
  nameOf,
  onInstall,
}: {
  catalog: ModuleCatalog;
  nameOf: (moduleId: string) => string;
  onInstall: (modules: CatalogModule[]) => void;
}) {
  const t = useTranslations("modules.catalog");
  const locale = useLanguage();
  const queryClient = useQueryClient();
  const [words, setWords] = useState("");
  // the module outlives its window, so the window can animate out with its contents
  const [shown, setShown] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const check = useMutation({
    ...checkModuleCatalogMutation(),
    meta: QUIET_SUCCESS,
    onSuccess: (fresh) => {
      queryClient.setQueryData(getModuleCatalogQueryKey(), fresh);
      void queryClient.invalidateQueries({ queryKey: getUpdatesQueryKey() });
    },
  });
  const wanted = words.trim().toLowerCase();
  const modules = catalog.modules
    .filter(({ name, description }) =>
      `${name[locale]} ${description[locale]}`.toLowerCase().includes(wanted),
    )
    .toSorted(
      (a, b) =>
        ORDER.indexOf(a.state) - ORDER.indexOf(b.state) ||
        a.name[locale].localeCompare(b.name[locale], locale),
    );
  const details = catalog.modules.find(({ slug }) => slug === shown) ?? null;

  return (
    <section className="flex flex-col gap-4" aria-label={t("title")}>
      <div className="flex items-center gap-2">
        <SearchField value={words} onChange={setWords} label={t("search")} />
        <Button loading={check.isPending} onClick={() => check.mutate({})}>
          <ArrowClockwise weight="bold" aria-hidden="true" />
          {t("check")}
        </Button>
      </div>
      {catalog.failed && (
        <NoteBox tone="warn">{t(catalog.modules.length > 0 ? "older" : "unreachable")}</NoteBox>
      )}
      {modules.length === 0 && (catalog.modules.length > 0 || !catalog.failed) && (
        <div className="text-muted-foreground flex flex-col items-center gap-2 py-14 text-center text-sm">
          <Storefront weight="duotone" className="size-8" aria-hidden="true" />
          <p>{t(wanted === "" ? "empty" : "nothingFound")}</p>
        </div>
      )}
      <ul className="grid gap-3 sm:grid-cols-[repeat(auto-fill,minmax(16rem,1fr))]">
        {modules.map((module) => (
          <CatalogCard
            key={module.slug}
            module={module}
            onInstall={() => onInstall([module])}
            onDetails={() => {
              setShown(module.slug);
              setOpen(true);
            }}
          />
        ))}
      </ul>
      <CatalogDialog
        module={details}
        open={open}
        nameOf={nameOf}
        onInstall={() => {
          setOpen(false);
          if (details) onInstall([details]);
        }}
        onClose={() => setOpen(false)}
      />
    </section>
  );
}
