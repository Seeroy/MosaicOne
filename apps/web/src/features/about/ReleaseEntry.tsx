"use client";

import type { HubRelease } from "@mosaic/api-client";
import { Markdown } from "@mosaic/ui/components/chat/markdown";
import { Badge } from "@mosaic/ui/components/ui/badge";
import { cn } from "@mosaic/ui/lib/utils";
import { ArrowSquareOut } from "@phosphor-icons/react";
import { useFormatter, useTranslations } from "next-intl";

/** One version on the line of the history */
export function ReleaseEntry({
  release,
  newest,
  installed,
  last,
}: {
  release: HubRelease;
  newest: boolean;
  installed: boolean;
  last: boolean;
}) {
  const t = useTranslations("about.changelog");
  const format = useFormatter();
  const { version, name, notes, url, publishedAt, prerelease } = release;
  return (
    <li className={cn("relative pl-8", !last && "pb-8")}>
      {!last && (
        <span aria-hidden="true" className="bg-border absolute top-3 bottom-0 left-1.5 w-px" />
      )}
      <span
        aria-hidden="true"
        className={cn(
          "border-card absolute top-1.5 left-0 size-3.5 rounded-full border-2",
          newest ? "bg-accent ring-accent/25 ring-2" : "bg-border-strong",
        )}
      />
      <div className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
          <h3 className="font-mono text-sm font-semibold">v{version}</h3>
          {newest && <Badge variant="secondary">{t("newest")}</Badge>}
          {installed && <Badge variant="outline">{t("installed")}</Badge>}
          {prerelease && <Badge variant="outline">{t("prerelease")}</Badge>}
          {publishedAt !== null && (
            <time dateTime={publishedAt.toISOString()} className="text-meta text-xs">
              {format.dateTime(publishedAt, {
                day: "numeric",
                month: "short",
                year: "numeric",
              })}
            </time>
          )}
        </div>
        {name !== null && name !== version && name !== `v${version}` && (
          <p className="text-sm font-medium">{name}</p>
        )}
        {notes.trim() !== "" && (
          <Markdown className="text-muted-foreground text-sm">{notes}</Markdown>
        )}
        <a
          href={url}
          target="_blank"
          rel="noreferrer noopener"
          className="text-muted-foreground hover:text-foreground focus-visible:ring-ring rounded-small inline-flex w-fit items-center gap-1 text-xs outline-none focus-visible:ring-2"
        >
          {t("open")}
          <ArrowSquareOut weight="duotone" className="size-3.5" aria-hidden="true" />
        </a>
      </div>
    </li>
  );
}
