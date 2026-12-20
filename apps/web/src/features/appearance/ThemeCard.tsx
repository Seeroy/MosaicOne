"use client";

import type { ThemeTokens } from "@mosaic/api-client";
import { Badge } from "@mosaic/ui/components/ui/badge";
import { Button } from "@mosaic/ui/components/ui/button";
import { Card } from "@mosaic/ui/components/ui/card";
import { Check, Copy, DownloadSimple, PencilSimple, Trash, Warning } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { ThemeAction } from "./ThemeAction";
import { ThemePreview } from "./ThemePreview";

/** A theme with both of its modes; only the owner's own themes can be edited and removed */
export function ThemeCard({
  name,
  tokens,
  warnings,
  on,
  activating,
  onActivate,
  onDuplicate,
  onExport,
  onEdit,
  onRemove,
}: {
  name: string;
  tokens: ThemeTokens;
  /** how many pairs of colours are hard to read */
  warnings: number;
  on: boolean;
  activating: boolean;
  onActivate: () => void;
  onDuplicate: () => void;
  onExport: () => void;
  onEdit?: () => void;
  onRemove?: () => void;
}) {
  const t = useTranslations("appearance");
  return (
    <li className="flex">
      <Card className="min-w-0 flex-1 gap-3 overflow-hidden p-0">
        <div className="grid grid-cols-2">
          <ThemePreview tokens={tokens} mode="dark" />
          <ThemePreview tokens={tokens} mode="light" />
        </div>
        <div className="flex flex-wrap items-center gap-2 px-4 pb-4">
          <h2 className="min-w-0 flex-1 truncate text-[15px] font-semibold">{name}</h2>
          {warnings > 0 && (
            <Badge variant="outline">
              <Warning weight="duotone" aria-hidden="true" />
              {t("hardToRead", { count: warnings })}
            </Badge>
          )}
          <div className="flex w-full flex-wrap items-center gap-1">
            {on ? (
              <Badge variant="secondary">
                <Check weight="bold" aria-hidden="true" />
                {t("on")}
              </Badge>
            ) : (
              <Button size="sm" variant="primary" loading={activating} onClick={onActivate}>
                <Check weight="bold" aria-hidden="true" />
                {t("use")}
              </Button>
            )}
            <span className="flex-1" />
            <ThemeAction icon={Copy} label={t("duplicate")} theme={name} onClick={onDuplicate} />
            <ThemeAction
              icon={DownloadSimple}
              label={t("export")}
              theme={name}
              onClick={onExport}
            />
            {onEdit && (
              <ThemeAction icon={PencilSimple} label={t("edit")} theme={name} onClick={onEdit} />
            )}
            {onRemove && (
              <ThemeAction icon={Trash} label={t("remove")} theme={name} onClick={onRemove} />
            )}
          </div>
        </div>
      </Card>
    </li>
  );
}
