"use client";

import { Button } from "@mosaic/ui/components/ui/button";
import { Card } from "@mosaic/ui/components/ui/card";
import { Switch } from "@mosaic/ui/components/ui/switch";
import { cn } from "@mosaic/ui/lib/utils";
import { GearSix, type Icon } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { type ReactNode, useId } from "react";

export function ExtensionCard({
  icon: Mark,
  title,
  meta,
  description,
  badges,
  enabled,
  pending,
  onToggle,
  onOpen,
  children,
}: {
  icon: Icon;
  title: string;
  meta: string;
  description: string;
  badges: ReactNode;
  enabled: boolean;
  pending: boolean;
  onToggle: (enabled: boolean) => void;
  onOpen: () => void;
  children?: ReactNode;
}) {
  const t = useTranslations("extensions");
  const id = useId();
  return (
    <li className="flex min-w-0">
      <Card className="min-w-0 flex-1 gap-3 p-4">
        <div className={cn("flex items-center gap-3", !enabled && "opacity-60")}>
          <span className="bg-accent-soft text-accent-text rounded-small grid size-9 shrink-0 place-items-center">
            <Mark weight="duotone" className="size-5" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <h3 className="truncate text-[15px] font-semibold">{title}</h3>
            <p className="text-muted-foreground truncate font-mono text-xs">{meta}</p>
          </div>
        </div>
        {description !== "" && (
          <p
            className={cn(
              "text-muted-foreground line-clamp-2 text-[13px]",
              !enabled && "opacity-60",
            )}
          >
            {description}
          </p>
        )}
        <div className="mt-auto flex flex-wrap items-center gap-1.5">{badges}</div>
        <div className="border-border flex items-center gap-2 border-t pt-3">
          <Switch id={id} checked={enabled} disabled={pending} onCheckedChange={onToggle} />
          <label htmlFor={id} className="text-muted-foreground flex-1 text-sm">
            {enabled ? t("on") : t("off")}
            <span className="sr-only">: {title}</span>
          </label>
          <Button size="sm" onClick={onOpen}>
            <GearSix weight="duotone" aria-hidden="true" />
            {t("settings")}
          </Button>
        </div>
        {children}
      </Card>
    </li>
  );
}
