import type { Locale } from "@mosaic/i18n";
import { moduleMenu } from "../module-commands.ts";
import { botTexts } from "../texts.ts";
import type { BotOptions } from "./options.ts";

const CORE_COMMANDS: readonly string[] = ["note", "task", "remind", "cal", "memory"];

export function botMenu(
  options: BotOptions,
  locale: Locale,
): Array<{ command: string; description: string }> {
  const { commands } = botTexts(locale);
  if (!options.chat) return [];
  return [
    ...(options.capture
      ? [
          { command: "note", description: commands.note },
          { command: "task", description: commands.task },
          { command: "remind", description: commands.remind },
        ]
      : []),
    ...(options.calendar ? [{ command: "cal", description: commands.cal }] : []),
    ...(options.memory ? [{ command: "memory", description: commands.memory }] : []),
    // a command of the core wins over a module's of the same name, as when it is typed
    ...(options.moduleCommands
      ? moduleMenu(options.moduleCommands, locale).filter(
          ({ command }) => !CORE_COMMANDS.includes(command),
        )
      : []),
    { command: "fresh", description: commands.fresh },
    { command: "new", description: commands.new },
    { command: "main", description: commands.main },
    { command: "auto", description: commands.auto },
    { command: "usage", description: commands.usage },
    { command: "stop", description: commands.stop },
    { command: "help", description: commands.help },
  ];
}
