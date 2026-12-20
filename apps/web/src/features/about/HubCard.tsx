"use client";

import type { AboutHub } from "@mosaic/api-client";
import { LogoMark } from "@mosaic/ui/components/logo";
import { Button } from "@mosaic/ui/components/ui/button";
import { Card } from "@mosaic/ui/components/ui/card";
import { Bug, GithubLogo, Tag } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { UpdateStatus } from "./UpdateStatus";

const LINKS = [
  { key: "repository", path: "", icon: GithubLogo },
  { key: "releases", path: "/releases", icon: Tag },
  { key: "issues", path: "/issues/new", icon: Bug },
] as const;

/** The name and the version of the hub, its links and whether a newer version is out */
export function HubCard({ about }: { about: AboutHub }) {
  const t = useTranslations("about");
  return (
    <Card className="flex-row flex-wrap items-start gap-5 p-5">
      <span className="bg-surface-warm rounded-card grid size-16 shrink-0 place-items-center">
        <LogoMark className="size-11" />
      </span>
      <div className="min-w-0 flex-1 basis-64">
        <p className="flex items-baseline gap-2">
          <span className="text-[22px] font-semibold tracking-tight">MosaicOne</span>
          <span className="text-muted-foreground font-mono text-[15px]">v{about.version}</span>
        </p>
        <p className="text-muted-foreground mt-1 text-sm">{t("tagline")}</p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          {LINKS.map(({ key, path, icon: Icon }) => (
            <Button
              key={key}
              variant="outline"
              size="sm"
              render={
                <a href={`${about.repository}${path}`} target="_blank" rel="noreferrer noopener" />
              }
            >
              <Icon weight="duotone" aria-hidden="true" />
              {t(`links.${key}`)}
            </Button>
          ))}
        </div>
      </div>
      <UpdateStatus about={about} />
    </Card>
  );
}
