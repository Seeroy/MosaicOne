"use client";

import { CaretRight, Wrench } from "@phosphor-icons/react";
import { cn } from "@mosaic/ui/lib/utils";
import { useTranslations } from "next-intl";
import { useState } from "react";
import type { ToolLineView } from "./chat-state.ts";
import { ToolLine } from "./ToolLine";

// views, cards, undo and writes made without asking stay visible
const standsOut = (line: ToolLineView): boolean =>
  line.withoutCard ||
  (line.status === "ok" &&
    !line.undone &&
    (line.view !== null || line.artifact !== null || line.undoable));

/** Folded into one line once the run is done */
export function ToolList({
  lines,
  running,
  onUndo,
}: {
  lines: ToolLineView[];
  running: boolean;
  onUndo: (toolCallId: string) => void;
}) {
  const t = useTranslations("chat");
  const [open, setOpen] = useState(false);
  if (lines.length === 0) return null;
  const folded = running ? [] : lines.filter((line) => !standsOut(line));
  const fold = folded.length > 1;
  const failed = folded.filter((line) => line.status === "failed").length;
  return (
    <div className="flex flex-col gap-1.5">
      {fold && (
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          className="text-muted-foreground hover:text-foreground focus-visible:ring-ring inline-flex items-center gap-2 self-start rounded-small text-xs outline-none focus-visible:ring-2"
        >
          <Wrench weight="duotone" className="size-3.5" aria-hidden="true" />
          {t("toolsSummary", { count: folded.length })}
          {failed > 0 && <span className="text-danger">{t("toolsFailed", { count: failed })}</span>}
          <CaretRight
            weight="bold"
            className={cn(
              "size-2.5 transition-transform motion-reduce:transition-none",
              open && "rotate-90",
            )}
            aria-hidden="true"
          />
        </button>
      )}
      {lines.map((line) =>
        fold && !open && folded.includes(line) ? null : (
          <div key={line.callId} className={cn(fold && folded.includes(line) && "pl-5")}>
            <ToolLine line={line} onUndo={onUndo} />
          </div>
        ),
      )}
    </div>
  );
}
