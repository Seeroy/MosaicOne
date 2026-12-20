"use client";

import {
  type CatalogModule,
  listModulePackagesOptions,
  type ModulePackage,
} from "@mosaic/api-client";
import { Segmented } from "@mosaic/ui/components/segmented";
import { Button } from "@mosaic/ui/components/ui/button";
import { PuzzlePiece, Storefront, UploadSimple } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { parseAsStringLiteral, useQueryState } from "nuqs";
import { useRef, useState } from "react";
import { SettingsPage } from "@/features/settings/SettingsPage";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { CatalogView } from "./catalog/CatalogView";
import { PulledNotice } from "./catalog/PulledNotice";
import { UpdatesBanner } from "./catalog/UpdatesBanner";
import { useModuleCatalog } from "./catalog/useModuleCatalog.ts";
import { withNeeds } from "./catalog/with-needs.ts";
import { InstallDialog } from "./install/InstallDialog";
import type { Batch, PackageSource } from "./install/model.ts";
import { ModuleCard } from "./ModuleCard";
import { ModuleSourceList } from "./ModuleSourceList";
import { MyModuleList } from "./MyModuleList";
import { InstallRequestList } from "./requests/InstallRequestList";
import { RemoveDialog } from "./RemoveDialog";
import { SettingsDialog } from "./SettingsDialog";
import { TrustDialog } from "./TrustDialog";
import { ModuleSlot } from "@/shared/modules/ModuleSlot";
import { useOpenItem } from "@/shared/navigation/useOpenItem";
import { FileDropOverlay } from "@/shared/drop/FileDropOverlay";
import { useFileDrop } from "@/shared/drop/useFileDrop.ts";
import { useIsAdministrator } from "@/shared/access/useIsAdministrator.ts";
import { useLanguage } from "@/shared/i18n/useLanguage";

const VIEWS = ["installed", "catalog"] as const;

export function ModulesScreen() {
  const t = useTranslations("modules");
  const locale = useLanguage();
  // packages are the installation's: others see them and set their own parameters
  const administrator = useIsAdministrator();
  const manage = administrator === true;
  const list = useQuery({ ...listModulePackagesOptions(), refetchInterval: 15_000 });
  const picker = useRef<HTMLInputElement>(null);
  // the batch outlives its window, so the window can animate out with its contents
  const [batch, setBatch] = useState<Batch | null>(null);
  const [installing, setInstalling] = useState(false);
  const [trusting, setTrusting] = useState<ModulePackage | null>(null);
  const [removing, setRemoving] = useState<ModulePackage | null>(null);
  const packages = list.data?.packages ?? [];
  // `?module=<slug>` links to module settings
  const settings = useOpenItem("module");
  const configuring = packages.find((module) => module.slug === settings.id) ?? null;

  const [view, setView] = useQueryState(
    "view",
    parseAsStringLiteral(VIEWS).withDefault("installed"),
  );
  const catalogQuery = useModuleCatalog(manage);
  const catalog = catalogQuery.data;
  const offered = catalog?.modules ?? [];
  const updates = offered.filter(({ state }) => state === "update");
  const browsing = manage && view === "catalog" && catalog?.enabled === true;

  const start = (sources: PackageSource[]): void => {
    if (sources.length === 0) return;
    setBatch((last) => ({ id: (last?.id ?? 0) + 1, sources }));
    setInstalling(true);
  };
  const pick = (files: File[]): void =>
    start(files.map((file) => ({ kind: "file", name: file.name, file })));
  const take = (modules: CatalogModule[]): void =>
    start(
      withNeeds(modules, offered).map(({ slug, name }) => ({
        kind: "catalog",
        name: name[locale],
        slug,
      })),
    );
  const updateOf = ({ moduleId }: ModulePackage): CatalogModule | undefined =>
    updates.find((module) => module.moduleId === moduleId);
  const nameOf = (moduleId: string): string =>
    [...packages, ...offered].find((module) => module.moduleId === moduleId)?.name[locale] ??
    moduleId;
  const drop = useFileDrop(pick);

  return (
    <div className="relative h-full" {...(manage && drop.handlers)}>
      {drop.over && (
        <FileDropOverlay title={t("install.drop.title")} hint={t("install.drop.hint")} />
      )}
      <SettingsPage
        subtitle={
          manage && packages.length > 0
            ? t("summary", {
                on: packages.filter((module) => module.status !== "disabled").length,
                total: packages.length,
              })
            : t(administrator === false ? "mine.subtitle" : "subtitle")
        }
        actions={
          manage && (
            <>
              <Button variant="primary" onClick={() => picker.current?.click()}>
                <UploadSimple weight="duotone" />
                {t("installFromFile")}
              </Button>
              <input
                ref={picker}
                type="file"
                multiple
                accept=".mosaicmod,application/zip"
                className="sr-only"
                tabIndex={-1}
                aria-label={t("installFromFile")}
                onChange={(event) => {
                  pick([...(event.target.files ?? [])]);
                  // lets the same file be picked again after a failure
                  event.target.value = "";
                }}
              />
            </>
          )
        }
      >
        {manage && catalog?.enabled && (
          <Segmented
            label={t("title")}
            value={view}
            onChange={(next) => void setView(next)}
            options={[
              { value: "installed", label: t("catalog.views.installed"), icon: PuzzlePiece },
              { value: "catalog", label: t("catalog.views.catalog"), icon: Storefront },
            ]}
          />
        )}

        <FailureNotice error={list.error ?? catalogQuery.error} />

        {manage && catalog && <PulledNotice pulled={catalog.pulled} nameOf={nameOf} />}

        {browsing && <CatalogView catalog={catalog} nameOf={nameOf} onInstall={take} />}

        {administrator === false && <MyModuleList onSettings={settings.open} />}

        {manage && !browsing && !list.isPending && packages.length === 0 && (
          <div className="text-muted-foreground flex flex-col items-center gap-2 py-14 text-center text-sm">
            <PuzzlePiece weight="duotone" className="size-8" aria-hidden="true" />
            <p className="text-foreground font-medium">{t("empty")}</p>
            <p>{t("emptyHint")}</p>
          </div>
        )}

        {manage && <InstallRequestList />}

        {manage && !browsing && <UpdatesBanner updates={updates} onInstall={take} />}

        {manage && !browsing && <ModuleSourceList />}

        {manage && !browsing && (
          <ul
            className="grid gap-3 sm:grid-cols-[repeat(auto-fill,minmax(16rem,1fr))]"
            aria-label={t("title")}
          >
            {packages.map((module) => (
              <ModuleCard
                key={module.id}
                module={module}
                update={updateOf(module)?.version ?? null}
                onUpdate={() => {
                  const update = updateOf(module);
                  if (update) take([update]);
                  else picker.current?.click();
                }}
                onTrust={() => setTrusting(module)}
                onRemove={() => setRemoving(module)}
                onSettings={() => settings.open(module.slug)}
              />
            ))}
          </ul>
        )}

        {!browsing && <ModuleSlot slot="settings.section" className="flex flex-col gap-3" />}

        {manage && (
          <>
            <InstallDialog batch={batch} open={installing} onClose={() => setInstalling(false)} />
            <TrustDialog module={trusting} onClose={() => setTrusting(null)} />
            <RemoveDialog module={removing} onClose={() => setRemoving(null)} />
          </>
        )}
        <SettingsDialog module={configuring} onClose={settings.close} />
      </SettingsPage>
    </div>
  );
}
