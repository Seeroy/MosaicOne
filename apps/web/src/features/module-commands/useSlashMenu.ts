"use client";

import type { ModuleCommand } from "@mosaic/api-client";
import { type KeyboardEvent, useEffect, useId, useState } from "react";
import { useLanguage } from "@/shared/i18n/useLanguage";
import { commandPrefix, matchCommands } from "./command-text.ts";

/** The list under a slash in a text field: the field keeps the focus, the keys move through the list */
export function useSlashMenu({
  text,
  commands,
  onPick,
}: {
  text: string;
  commands: readonly ModuleCommand[];
  onPick: (command: ModuleCommand) => void;
}) {
  const locale = useLanguage();
  const id = useId();
  const [focused, setFocused] = useState(false);
  const [dismissed, setDismissed] = useState<string | null>(null);
  const [moved, setMoved] = useState({ text: "", index: 0 });
  const prefix = commandPrefix(text);
  const matches = prefix === null ? [] : matchCommands(commands, prefix, locale);
  const open = focused && matches.length > 0 && dismissed !== text;
  // new words start from the top again
  const active = moved.text === text ? Math.min(moved.index, matches.length - 1) : 0;
  const optionId = (index: number): string => `${id}-${index}`;

  useEffect(() => {
    if (open) document.getElementById(`${id}-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [open, active, id]);

  const move = (by: number): void =>
    setMoved({ text, index: (active + by + matches.length) % matches.length });

  /** true when the key was meant for the list */
  const onKeyDown = (event: KeyboardEvent): boolean => {
    if (!open || event.nativeEvent.isComposing) return false;
    const chosen = matches[active];
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      move(event.key === "ArrowDown" ? 1 : -1);
    } else if (event.key === "Escape") {
      event.stopPropagation();
      setDismissed(text);
    } else if ((event.key === "Tab" || event.key === "Enter") && !event.shiftKey && chosen) {
      // a name typed in full is sent by Enter, the list has nothing to add
      if (event.key === "Enter" && chosen.command === prefix) return false;
      onPick(chosen);
    } else return false;
    event.preventDefault();
    return true;
  };

  return {
    open,
    matches,
    active,
    listId: id,
    optionId,
    onKeyDown,
    onHover: (index: number) => setMoved({ text, index }),
    onFocus: () => setFocused(true),
    onBlur: () => setFocused(false),
  };
}

export type SlashMenuState = ReturnType<typeof useSlashMenu>;
