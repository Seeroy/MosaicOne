"use client";

import { type SkillCatalog, searchSkillCatalogOptions } from "@mosaic/api-client";
import { Badge } from "@mosaic/ui/components/ui/badge";
import { Button } from "@mosaic/ui/components/ui/button";
import { DownloadSimple } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { SearchField } from "./SearchField";

type Found = SkillCatalog["skills"][number];

const keyOf = (skill: Pick<Found, "catalog" | "name">): string => `${skill.catalog}/${skill.name}`;

export function CatalogSearch({
  busy,
  onInstall,
}: {
  busy: Pick<Found, "catalog" | "name"> | null;
  onInstall: (skill: Pick<Found, "catalog" | "name">) => void;
}) {
  const t = useTranslations("extensions.add");
  const [query, setQuery] = useState("");
  const catalog = useQuery(searchSkillCatalogOptions({ query: { q: query } }));
  const skills = catalog.data?.skills ?? [];
  return (
    <div className="flex flex-col gap-3">
      <SearchField label={t("searchSkills")} action={t("search")} onSearch={setQuery} />
      <FailureNotice error={catalog.error} />
      {catalog.isFetching && <p className="text-muted-foreground text-sm">{t("loading")}</p>}
      {catalog.data && catalog.data.unavailable.length > 0 && (
        <p role="status" className="text-warn text-sm">
          {t("silentCatalogs", { names: catalog.data.unavailable.join(", ") })}
        </p>
      )}
      {!catalog.isFetching && catalog.data && skills.length === 0 && (
        <p className="text-muted-foreground text-sm">{t("nothing")}</p>
      )}
      <ul className="flex flex-col gap-1.5">
        {skills.map((skill) => (
          <li
            key={keyOf(skill)}
            className="border-border rounded-control flex items-center gap-3 border px-3 py-2.5"
          >
            <div className="min-w-0 flex-1">
              <p className="flex flex-wrap items-center gap-2 font-mono text-sm font-medium">
                {skill.name}
                <Badge variant="outline">{skill.repository}</Badge>
              </p>
              <p className="text-muted-foreground line-clamp-2 text-[13px]">{skill.description}</p>
            </div>
            <Button
              size="sm"
              loading={busy !== null && keyOf(busy) === keyOf(skill)}
              disabled={busy !== null}
              onClick={() => onInstall({ catalog: skill.catalog, name: skill.name })}
            >
              <DownloadSimple weight="bold" aria-hidden="true" />
              {t("install")}
            </Button>
          </li>
        ))}
      </ul>
    </div>
  );
}
