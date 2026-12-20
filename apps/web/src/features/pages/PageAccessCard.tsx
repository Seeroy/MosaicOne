"use client";

import {
  type HomePageRequest,
  type HomePageStatus,
  listModuleRegistryOptions,
} from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import { ShieldWarning } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import Link from "next/link";
import { coreToolOf } from "./core-tools";

/** Consent covers these read tools, these arguments and this page version (ADR-0055) */
export function PageAccessCard({
  status,
  busy,
  ready,
  outdated,
  onAllow,
  onShowLatest,
}: {
  status: HomePageStatus;
  busy: boolean;
  /** false while the shown data is older than the widget */
  ready: boolean;
  /** a newer page or list of data arrived while this one was on screen */
  outdated: boolean;
  onAllow: () => void;
  onShowLatest: () => void;
}) {
  const t = useTranslations("pages");
  const locale = useLocale();
  const registry = useQuery(listModuleRegistryOptions());
  const unavailable = status.requests.some((request) => request.unavailable);

  const nameOf = (request: HomePageRequest): string => {
    if (request.module === null) {
      const core = coreToolOf(request.tool);
      return core ? t(`tools.${core}`) : request.tool;
    }
    const module = registry.data?.modules.find((item) => item.slug === request.module);
    const title = module?.name[locale === "en" ? "en" : "ru"] ?? request.module;
    return `${title}: ${request.tool}`;
  };

  return (
    <section
      aria-label={t("access.title")}
      className="bg-accent-soft rounded-control flex flex-col gap-2 p-3"
    >
      <h3 className="flex items-center gap-2 text-sm font-semibold">
        <ShieldWarning weight="duotone" className="text-accent-text size-5" aria-hidden="true" />
        {status.changed ? t("access.changed") : t("access.title")}
      </h3>
      {status.changed && <p className="text-[13px]">{t("access.changedHint")}</p>}
      <ul className="flex flex-col gap-1">
        {status.requests.map((request) => (
          <li key={request.as} className="flex flex-col text-[13px]">
            <span>
              {nameOf(request)}
              {request.unavailable && (
                <span className="text-warn"> · {t("access.unavailable")}</span>
              )}
            </span>
            {Object.keys(request.input).length > 0 && (
              <code className="text-meta font-mono text-[11px] break-all">
                {JSON.stringify(request.input)}
              </code>
            )}
          </li>
        ))}
      </ul>
      <p className="text-muted-foreground text-[13px]">{t("access.warning")}</p>
      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          loading={busy}
          disabled={unavailable || outdated || !ready}
          onClick={onAllow}
        >
          {t("access.allow")}
        </Button>
        <Button
          size="sm"
          variant="ghost"
          render={<Link href={`/artifacts?open=${status.artifactId}`} />}
        >
          {t("access.review")}
        </Button>
      </div>
      {/* below the buttons, so they do not move when it appears */}
      {outdated && (
        <p role="status" className="flex flex-wrap items-center gap-2 text-[13px]">
          <span className="min-w-0 flex-1">{t("access.outdated")}</span>
          <Button size="sm" variant="ghost" onClick={onShowLatest}>
            {t("access.showLatest")}
          </Button>
        </p>
      )}
    </section>
  );
}
