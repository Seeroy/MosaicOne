"use client";

import type { TelegramConnection } from "@mosaic/api-client";
import { useTranslations } from "next-intl";

export function CommandList({ commands }: { commands: TelegramConnection["commands"] }) {
  const t = useTranslations("telegramSettings.behaviour");
  return (
    <>
      <h3 className="text-sm font-medium">{t("commands")}</h3>
      {commands.length === 0 ? (
        <p className="text-muted-foreground text-sm">{t("noCommands")}</p>
      ) : (
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          {commands.map((entry) => (
            <div key={entry.command} className="contents">
              <dt className="font-mono">/{entry.command}</dt>
              <dd className="text-muted-foreground">{entry.description}</dd>
            </div>
          ))}
        </dl>
      )}
    </>
  );
}
