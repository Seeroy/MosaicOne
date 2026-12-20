"use client";

import type { ModuleCommand } from "@mosaic/api-client";
import { DialogDescription, DialogHeader, DialogTitle } from "@mosaic/ui/components/ui/dialog";
import { useTranslations } from "next-intl";
import { useLanguage } from "@/shared/i18n/useLanguage";
import { CommandTile } from "./CommandTile";

export function CommandHeader({
  name,
  command,
}: {
  name: string;
  command: ModuleCommand | undefined;
}) {
  const t = useTranslations("moduleCommands");
  const locale = useLanguage();
  return (
    <DialogHeader>
      <div className="flex min-w-0 items-center gap-2.5 pr-8">
        <CommandTile command={command} />
        <DialogTitle className="min-w-0 truncate font-mono">/{name}</DialogTitle>
      </div>
      <DialogDescription>
        {command
          ? `${command.module.name[locale]} · ${command.description[locale]}`
          : t("unlisted")}
      </DialogDescription>
    </DialogHeader>
  );
}
