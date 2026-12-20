"use client";

import { useTranslations } from "next-intl";
import { useCallback } from "react";
import {
  matchCommands,
  type TypedCommand,
  typedCommand,
} from "@/features/module-commands/command-text.ts";
import { useModuleCommands } from "@/features/module-commands/useModuleCommands.ts";
import { moduleIcon } from "@/features/shell/useModuleNav.ts";
import { useLanguage } from "@/shared/i18n/useLanguage";
import type { PaletteItem } from "./palette-item.ts";

/** The commands of modules the typed words call for: `/name args` runs at once, a name alone asks */
export function useCommandItems(
  open: boolean,
  onCommand: (command: string, typed: TypedCommand | null) => void,
): (query: string) => PaletteItem[] {
  const t = useTranslations("palette");
  const locale = useLanguage();
  const commands = useModuleCommands(open);
  return useCallback(
    (query) => {
      const words = query.trim();
      const typed = typedCommand(words);
      const exact = typed && commands.find((item) => item.command === typed.command);
      const found = exact ? [exact] : matchCommands(commands, words.replace(/^\//, ""), locale);
      return found.map((item): PaletteItem => {
        const ready = exact && typed && typed.args !== "" ? typed : null;
        return {
          id: `command:${item.command}`,
          label: ready ? `/${item.command} ${ready.args}` : `/${item.command}`,
          snippet: ready ? t("runNow") : item.description[locale],
          group: "command",
          from: item.module.name[locale],
          icon: moduleIcon(item.module.tile.icon),
          run: () => onCommand(item.command, ready),
        };
      });
    },
    [commands, locale, onCommand, t],
  );
}
