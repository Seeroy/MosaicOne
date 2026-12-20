"use client";

import type { CatalogModule } from "@mosaic/api-client";
import { Badge } from "@mosaic/ui/components/ui/badge";
import { useFormatter, useTranslations } from "next-intl";
import { useLanguage } from "@/shared/i18n/useLanguage";

/** What changed in each version of a module, newest first */
export function ChangelogList({
  changelog,
  installed,
}: Pick<CatalogModule, "changelog"> & { installed: string | null }) {
  const t = useTranslations("modules.catalog");
  const format = useFormatter();
  const locale = useLanguage();
  if (changelog.length === 0) return null;
  return (
    <section className="flex flex-col gap-3">
      <h3 className="text-sm font-semibold">{t("changelog")}</h3>
      <ol className="flex flex-col gap-3">
        {changelog.map(({ version, date, notes }) => (
          <li key={version} className="flex flex-col gap-1">
            <p className="flex items-center gap-2 text-sm">
              <span className="font-mono font-medium">v{version}</span>
              <time dateTime={date} className="text-meta text-xs">
                {format.dateTime(new Date(`${date}T00:00:00Z`), {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                  timeZone: "UTC",
                })}
              </time>
              {version === installed && <Badge variant="outline">{t("yours")}</Badge>}
            </p>
            <ul className="text-muted-foreground list-disc pl-5 text-[13px]">
              {notes[locale].map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </li>
        ))}
      </ol>
    </section>
  );
}
