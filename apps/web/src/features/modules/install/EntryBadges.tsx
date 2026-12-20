"use client";

import type { ModulePackageReview } from "@mosaic/api-client";
import { Badge } from "@mosaic/ui/components/ui/badge";
import { useTranslations } from "next-intl";
import { OfficialBadge } from "../OfficialBadge";
import { changeOf } from "./versions.ts";

/** What the file would change, whose it is and where its code would run */
export function EntryBadges({ review }: { review: ModulePackageReview }) {
  const t = useTranslations("modules");
  const change = changeOf(review);
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <Badge variant={change === "older" ? "destructive" : "secondary"}>
        {t(`install.change.${change}`, {
          from: review.installedVersion ?? "",
          to: review.version,
        })}
      </Badge>
      <Badge variant="outline">{t(`install.runs.${review.trust}`)}</Badge>
      {review.official ? (
        <OfficialBadge />
      ) : (
        <Badge variant={review.signature === "invalid" ? "destructive" : "outline"}>
          {t(`signature.${review.signature}`)}
        </Badge>
      )}
      {review.publisherKey !== null && (
        <span className="text-meta font-mono text-xs">
          {t("publisher", { key: review.publisherKey.slice(0, 16) })}
        </span>
      )}
    </div>
  );
}
