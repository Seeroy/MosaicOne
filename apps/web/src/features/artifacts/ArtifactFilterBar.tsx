"use client";

import { Segmented } from "@mosaic/ui/components/segmented";
import { SelectField } from "@mosaic/ui/components/select-field";
import { Button, buttonVariants } from "@mosaic/ui/components/ui/button";
import { Input } from "@mosaic/ui/components/ui/input";
import { Toggle } from "@mosaic/ui/components/ui/toggle";
import {
  Hash,
  ListBullets,
  MagnifyingGlass,
  PushPin,
  Shapes,
  SquaresFour,
  TreeStructure,
  X,
} from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { KINDS, SOURCES } from "./artifact-meta.ts";
import { ALL } from "./filter-field.ts";
import { type LibraryFilters, NO_FILTERS } from "./library-filters.ts";
import { OriginFilters } from "./OriginFilters";
import { PeriodFilter } from "./PeriodFilter";

export type ArtifactLayout = "grid" | "list";

export function ArtifactFilterBar({
  filters,
  tags,
  trashed,
  filtered,
  layout,
  onChange,
  onLayout,
}: {
  filters: LibraryFilters;
  tags: readonly string[];
  trashed: boolean;
  filtered: boolean;
  layout: ArtifactLayout;
  onChange: (change: Partial<LibraryFilters>) => void;
  onLayout: (layout: ArtifactLayout) => void;
}) {
  const t = useTranslations("artifacts");
  return (
    <div className="flex flex-wrap items-center gap-2" role="search">
      <div className="relative min-w-52 flex-1">
        <MagnifyingGlass
          weight="regular"
          className="text-meta pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
          aria-hidden="true"
        />
        <Input
          type="search"
          value={filters.search}
          onChange={(event) => onChange({ search: event.target.value })}
          placeholder={t("searchPlaceholder")}
          aria-label={t("searchPlaceholder")}
          className="pl-9"
        />
      </div>
      <SelectField
        className="w-auto min-w-36"
        aria-label={t("filters.kind")}
        icon={Shapes}
        value={filters.kind ?? ALL}
        onValueChange={(value) => onChange({ kind: KINDS.find((item) => item === value) ?? null })}
        options={[
          { value: ALL, label: t("filters.allKinds") },
          ...KINDS.map((item) => ({ value: item, label: t(`kind.${item}`) })),
        ]}
      />
      <SelectField
        className="w-auto min-w-36"
        aria-label={t("filters.source")}
        icon={TreeStructure}
        value={filters.source ?? ALL}
        onValueChange={(value) =>
          onChange({ source: SOURCES.find((item) => item === value) ?? null })
        }
        options={[
          { value: ALL, label: t("filters.allSources") },
          ...SOURCES.map((item) => ({ value: item, label: t(`source.${item}`) })),
        ]}
      />
      <OriginFilters
        trashed={trashed}
        moduleId={filters.moduleId}
        chatId={filters.chatId}
        onModule={(moduleId) => onChange({ moduleId })}
        onChat={(chatId) => onChange({ chatId })}
      />
      <PeriodFilter value={filters.period} onChange={(period) => onChange({ period })} />
      {tags.length > 0 && (
        <SelectField
          className="w-auto min-w-32"
          aria-label={t("filters.tag")}
          icon={Hash}
          value={filters.tag ?? ALL}
          onValueChange={(value) => onChange({ tag: value === ALL ? null : value })}
          options={[
            { value: ALL, label: t("filters.tag") },
            ...tags.map((item) => ({ value: item, label: `#${item}` })),
          ]}
        />
      )}
      {!trashed && (
        <Toggle
          pressed={filters.pinnedOnly}
          onPressedChange={(pinnedOnly) => onChange({ pinnedOnly })}
          className={buttonVariants({ variant: filters.pinnedOnly ? "primary" : "secondary" })}
        >
          <PushPin weight={filters.pinnedOnly ? "fill" : "duotone"} />
          {t("filters.pinnedOnly")}
        </Toggle>
      )}
      {filtered && (
        <Button variant="ghost" onClick={() => onChange(NO_FILTERS)}>
          <X weight="bold" />
          {t("filters.reset")}
        </Button>
      )}
      <Segmented
        className="ml-auto"
        label={t("viewLabel")}
        value={layout}
        onChange={onLayout}
        options={[
          { value: "grid", icon: SquaresFour, label: t("grid") },
          { value: "list", icon: ListBullets, label: t("list") },
        ]}
      />
    </div>
  );
}
