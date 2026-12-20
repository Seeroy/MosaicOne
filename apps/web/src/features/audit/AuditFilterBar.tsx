"use client";

import type { ListAuditResponse } from "@mosaic/api-client";
import { Segmented } from "@mosaic/ui/components/segmented";
import { Button } from "@mosaic/ui/components/ui/button";
import { Input } from "@mosaic/ui/components/ui/input";
import { Tooltip } from "@mosaic/ui/components/ui/tooltip";
import {
  FunnelSimple,
  Gear,
  ListChecks,
  MagnifyingGlass,
  Sparkle,
  User,
} from "@phosphor-icons/react";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import {
  ALL,
  type AuditFilters,
  narrowedCount,
  PERIOD_KEYS,
  type Period,
  type PerformerFilter,
  type ResultFilter,
} from "./audit-filters.ts";
import { SOURCES } from "./audit-sources.ts";
import { FilterSelect } from "./FilterSelect.tsx";
import { useActionText } from "./useActionText.ts";

const PERFORMERS = [
  { value: "all", icon: ListChecks },
  { value: "agent", icon: Sparkle },
  { value: "owner", icon: User },
  { value: "system", icon: Gear },
] as const;

export function AuditFilterBar({
  filters,
  onChange,
  page,
}: {
  filters: AuditFilters;
  onChange: (patch: Partial<AuditFilters>) => void;
  /** the first page carries the counts and the categories */
  page: ListAuditResponse | undefined;
}) {
  const t = useTranslations("audit");
  const format = useFormatter();
  const text = useActionText();
  const [narrowing, setNarrowing] = useState(false);
  const narrowed = narrowedCount(filters);
  const counts = page?.performers;

  return (
    <div role="search" className="flex flex-col gap-2 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <Segmented<PerformerFilter>
          label={t("performers")}
          value={filters.performer}
          onChange={(value) => onChange({ performer: value })}
          className="max-sm:w-full max-sm:[&_svg]:hidden"
          options={PERFORMERS.map(({ value, icon }) => ({
            value,
            icon,
            label: `${t(`tab.${value}`)}${counts ? ` ${format.number(counts[value])}` : ""}`,
          }))}
        />
        <div className="relative min-w-0 flex-1 basis-40">
          <MagnifyingGlass
            weight="duotone"
            className="text-meta pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2"
            aria-hidden="true"
          />
          <Input
            type="search"
            value={filters.search}
            onChange={(event) => onChange({ search: event.target.value })}
            placeholder={t("search")}
            aria-label={t("search")}
            className="pl-9"
          />
        </div>
        <Tooltip content={t("filters.title")}>
          <Button
            variant={narrowed > 0 || narrowing ? "secondary" : "ghost"}
            size="icon"
            aria-label={narrowed > 0 ? `${t("filters.title")}: ${narrowed}` : t("filters.title")}
            aria-expanded={narrowing}
            className={narrowed > 0 ? "text-accent-text" : ""}
            onClick={() => setNarrowing(!narrowing)}
          >
            <FunnelSimple weight={narrowed > 0 ? "bold" : "regular"} aria-hidden="true" />
          </Button>
        </Tooltip>
        {page && (
          <p role="status" className="text-meta ml-auto font-mono text-xs max-sm:hidden">
            {t("shown", { count: page.performers[filters.performer], total: page.total })}
          </p>
        )}
      </div>
      {narrowing && (
        <div className="flex flex-wrap gap-2">
          <FilterSelect
            label={t("filters.category")}
            value={filters.category}
            onChange={(category) => onChange({ category })}
            options={[
              { value: ALL, label: t("filters.anyCategory") },
              ...(page?.categories ?? []).map((value) => ({ value, label: text.area(value) })),
            ]}
          />
          <FilterSelect
            label={t("filters.source")}
            value={filters.source}
            onChange={(source) => onChange({ source })}
            options={[
              { value: ALL, label: t("filters.anySource") },
              ...SOURCES.map((value) => ({ value, label: t(`source.${value}`) })),
            ]}
          />
          <FilterSelect<ResultFilter>
            label={t("filters.result")}
            value={filters.result}
            onChange={(result) => onChange({ result })}
            options={[
              { value: "all", label: t("filters.anyResult") },
              { value: "success", label: t("result.success") },
              { value: "failed", label: t("result.failed") },
            ]}
          />
          <FilterSelect<Period>
            label={t("filters.period")}
            value={filters.period}
            onChange={(period) => onChange({ period })}
            options={PERIOD_KEYS.map((value) => ({ value, label: t(`period.${value}`) }))}
          />
        </div>
      )}
    </div>
  );
}
