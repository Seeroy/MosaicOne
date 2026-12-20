import type { ModuleCommand } from "@mosaic/api-client";

// the same shape the bot takes a command in
const TYPED = /^\/([a-z0-9_]{1,64})(?:\s+([\s\S]*))?$/;
// a slash with one word and nothing after it: the name is still being typed
const TYPING = /^\/([^\s/]{0,64})$/;

const MAX_ARGS = 2000;

export interface TypedCommand {
  command: string;
  args: string;
}

export function typedCommand(text: string): TypedCommand | null {
  const match = TYPED.exec(text.trim());
  const command = match?.[1];
  if (command === undefined) return null;
  return { command, args: (match?.[2] ?? "").trim().slice(0, MAX_ARGS) };
}

export const commandPrefix = (text: string): string | null => TYPING.exec(text)?.[1] ?? null;

/** Those whose name starts with the words come first, then those that mention them */
export function matchCommands(
  commands: readonly ModuleCommand[],
  needle: string,
  locale: "ru" | "en",
): ModuleCommand[] {
  const wanted = needle.trim().toLowerCase();
  const named = commands.filter(({ command }) => command.startsWith(wanted));
  const mentioned = commands.filter(
    (item) =>
      !named.includes(item) &&
      [item.command, item.module.name[locale], item.description[locale]].some((words) =>
        words.toLowerCase().includes(wanted),
      ),
  );
  return [...named, ...mentioned];
}
