"use client";

import { MagnifyingGlass } from "@phosphor-icons/react";
import { CommandDialog } from "@/features/module-commands/CommandDialog";
import type { TypedCommand } from "@/features/module-commands/command-text.ts";
import { useCommandRun } from "@/features/module-commands/useCommandRun.ts";
import { revealSetting } from "@/features/settings/reveal-setting.ts";
import { onPaletteRequest } from "./open-palette.ts";
import { AskPanel } from "./AskPanel";
import { PaletteList } from "./PaletteList";
import { usePaletteItems } from "./usePaletteItems.ts";
import { isFoundPath, type PaletteItem } from "./palette-item.ts";
import { useAsk } from "./useAsk.ts";
import { useHubSearch } from "./useHubSearch.ts";
import { Dialog, DialogContent, DialogTitle } from "@mosaic/ui/components/ui/dialog";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useStableCallback } from "@/shared/hooks/useStableCallback.ts";

export function CommandPalette() {
  const t = useTranslations("palette");
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [active, setActive] = useState(0);

  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((value) => !value);
      }
    };
    window.addEventListener("keydown", onKey);
    const stopListening = onPaletteRequest(() => setOpen(true));
    return () => {
      window.removeEventListener("keydown", onKey);
      stopListening();
    };
  }, []);

  const runner = useCommandRun();
  const runAtOnce = async (typed: TypedCommand): Promise<void> => {
    if ((await runner.run(typed)) === "unknown") runner.refuse(typed, { code: "NOT_FOUND" });
  };
  const onCommand = useStableCallback((command: string, typed: TypedCommand | null): void => {
    if (typed === null) runner.ask(command);
    else void runAtOnce(typed);
  });

  // a command is not a thing to search for
  const found = useHubSearch(open && !query.startsWith("/") ? query : "");
  const shown = usePaletteItems(open, query, found, onCommand);
  const asking = useAsk(open, query);

  // arrows can move past the visible part of the list
  useEffect(() => {
    document.getElementById(`palette-option-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [active]);

  const leave = (): void => {
    setOpen(false);
    setQuery("");
  };

  const choose = (item: PaletteItem | undefined): void => {
    if (!item) return;
    leave();
    item.run?.();
    if (item.href) router.push(item.href);
    if (item.reveal) revealSetting(item.reveal);
  };

  const openFound = (path: string): void => {
    if (!isFoundPath(path)) return;
    leave();
    router.push(path);
  };

  return (
    <>
      <CommandDialog runner={runner} />
      <Dialog
        sheet={false}
        open={open}
        onOpenChange={(next) => {
          setOpen(next);
          if (!next) setQuery("");
          setActive(0);
        }}
      >
        <DialogContent
          className="top-[20%] translate-y-0 gap-0 p-0 sm:max-w-lg"
          showCloseButton={false}
        >
          <DialogTitle className="sr-only">{t("title")}</DialogTitle>
          <div className="border-border flex items-center gap-2 border-b px-4">
            <MagnifyingGlass
              weight="duotone"
              className="text-muted-foreground size-4"
              aria-hidden="true"
            />
            <input
              autoFocus
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setActive(0);
              }}
              onKeyDown={(event) => {
                if (event.key === "ArrowDown") {
                  event.preventDefault();
                  setActive((value) => Math.min(value + 1, shown.length - 1));
                } else if (event.key === "ArrowUp") {
                  event.preventDefault();
                  setActive((value) => Math.max(value - 1, 0));
                } else if (event.key === "Enter") {
                  event.preventDefault();
                  // with nothing to open, Enter asks
                  if (event.metaKey || event.ctrlKey || shown.length === 0) asking.ask();
                  else choose(shown[active]);
                }
              }}
              placeholder={t("placeholder")}
              aria-label={t("title")}
              role="combobox"
              aria-expanded="true"
              aria-controls="palette-list"
              aria-activedescendant={shown.length > 0 ? `palette-option-${active}` : undefined}
              className="h-12 flex-1 bg-transparent text-[15px] outline-none"
            />
            <kbd className="text-meta font-mono text-[11px]">Esc</kbd>
          </div>
          <AskPanel ask={asking} onOpen={openFound} onLeave={leave} />
          <PaletteList items={shown} active={active} onActive={setActive} onChoose={choose} />
        </DialogContent>
      </Dialog>
    </>
  );
}
