"use client";

import { ArrowUUpLeft, Brain, CircleNotch, Wrench } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { ArtifactCard } from "@/features/artifacts/ArtifactCard";
import { MemoryChangeLink } from "@/features/memory/MemoryChangeLink";
import { changesMemory, type ToolLineView } from "./chat-state.ts";
import { PinViewButton } from "./PinViewButton";
import { ViewBlock } from "./ViewBlock";

export function ToolLine({
  line,
  onUndo,
}: {
  line: ToolLineView;
  onUndo: (toolCallId: string) => void;
}) {
  const t = useTranslations("chat");
  const memory = changesMemory(line.name);
  // a view or artifact replaces the plain line, "Undo" stays under it while allowed
  const block = line.view ? (
    <ViewBlock node={line.view} toolCallId={line.toolCallId} />
  ) : line.artifact ? (
    <ArtifactCard artifact={line.artifact} />
  ) : null;
  if (block && line.status === "ok" && !line.undone) {
    return (
      <div className="flex flex-col gap-1">
        {block}
        {line.withoutCard && (
          <span className="text-muted-foreground text-xs">{t("withoutCard")}</span>
        )}
        {line.view && line.name === "show_view" && line.toolCallId !== null && (
          <PinViewButton toolCallId={line.toolCallId} />
        )}
        {line.undoable && line.toolCallId !== null && (
          <button
            type="button"
            onClick={() => onUndo(line.toolCallId ?? "")}
            className="text-accent-text hover:underline focus-visible:ring-ring inline-flex items-center gap-1 self-start rounded-small text-xs outline-none focus-visible:ring-2"
          >
            <ArrowUUpLeft className="size-3" aria-hidden="true" />
            {t("undo")}
          </button>
        )}
      </div>
    );
  }
  const Icon = memory ? Brain : Wrench;
  return (
    <div className="text-muted-foreground flex flex-col gap-1 text-xs">
      <div className="flex flex-wrap items-center gap-2">
        {line.status === "running" ? (
          <CircleNotch
            className="size-3.5 animate-spin motion-reduce:animate-none"
            aria-hidden="true"
          />
        ) : (
          <Icon
            weight="duotone"
            className={memory ? "text-accent-text size-3.5" : "size-3.5"}
            aria-hidden="true"
          />
        )}
        <span className={line.status === "failed" ? "text-danger" : "break-words"}>
          {line.status === "failed" ? t("toolFailed", { title: line.title }) : line.title}
        </span>
        {line.withoutCard && <span className="text-muted-foreground">· {t("withoutCard")}</span>}
        {line.undone && <span className="text-muted-foreground">· {t("undone")}</span>}
        {memory && line.status === "ok" && line.toolCallId !== null && (
          <MemoryChangeLink toolCallId={line.toolCallId} />
        )}
        {line.undoable && line.toolCallId !== null && (
          <button
            type="button"
            onClick={() => onUndo(line.toolCallId ?? "")}
            className="text-accent-text hover:underline focus-visible:ring-ring inline-flex items-center gap-1 rounded-small outline-none focus-visible:ring-2"
          >
            <ArrowUUpLeft className="size-3" aria-hidden="true" />
            {t("undo")}
          </button>
        )}
      </div>
    </div>
  );
}
