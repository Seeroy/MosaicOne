"use client";

import type { Attachment } from "@mosaic/api-client";
import {
  ArrowBendDownRight,
  ArrowsClockwise,
  CaretLeft,
  CaretRight,
  HourglassMedium,
  Sparkle,
  User,
} from "@phosphor-icons/react";
import { Button } from "@mosaic/ui/components/ui/button";
import { feedRow } from "@mosaic/ui/lib/feed-row";
import type { ModelValue } from "@mosaic/ui/lib/model-options";
import { cn } from "@mosaic/ui/lib/utils";
import { useFormatter, useTranslations } from "next-intl";
import { ModelPicker } from "@/features/ai-settings/ModelPicker";
import { CHAT_TEXT_CLASS } from "@/features/appearance/chat-text.ts";
import type { ToolLineView, UsageView } from "./chat-state.ts";
import { Markdown } from "@mosaic/ui/components/chat/markdown";
import { DecidedCard } from "./DecidedCard";
import type { DecidedCardView } from "./decided.ts";
import { JobFeedback } from "./JobFeedback";
import { MessageAttachments } from "./MessageAttachments";
import { ToolList } from "./ToolList";
import { useSmoothText } from "./useSmoothText";
import { UsageFooter } from "./UsageFooter";
import { ModuleSlot } from "@/shared/modules/ModuleSlot";
import { Tooltip } from "@mosaic/ui/components/ui/tooltip";
import { CopyButton } from "@/shared/copy/CopyButton";
import { ChannelIcon } from "./ChannelIcon.tsx";
import { memo } from "react";

export interface MessageView {
  id: string;
  role: "user" | "assistant";
  channel: string;
  text: string;
  runId: string | null;
  /** the part of the main conversation; null for its first one and in chats */
  partId: string | null;
  /** what the run that wrote this answer used */
  usage: UsageView | null;
  /** set when the chosen model failed and a spare one wrote this answer */
  fallback: { from: string; to: string; code: string } | null;
  /** the tools that run used, from the stored history */
  tools: ToolLineView[];
  /** the cards of that run the owner already answered, folded to a line each */
  decisions: DecidedCardView[];
  /** files the owner attached */
  attachments: Attachment[];
  /** an answer made again: which variant is shown out of how many; null for a single answer */
  variant: { groupId: string; index: number; count: number } | null;
  /** the job run that sent this message */
  job: { jobId: string; jobRunId: string } | null;
  /** a message of the owner that waits for the answer going before it */
  queued: boolean;
  createdAt: Date;
}

function MessageRowView({
  message,
  found = false,
  onUndo,
  onRegenerate,
  onVariant,
  onContinue,
}: {
  message: MessageView;
  /** the message a search led to */
  found?: boolean;
  onUndo: (toolCallId: string) => void;
  /** only the last answer of a chat can be made again */
  onRegenerate?: ((model?: ModelValue) => void) | undefined;
  onVariant?: ((groupId: string, index: number) => void) | undefined;
  /** set for a message of an older part of the main conversation */
  onContinue?: ((messageId: string) => void) | undefined;
}) {
  const t = useTranslations("chat");
  const parts = useTranslations("conversationParts.part");
  const format = useFormatter();
  const mine = message.role === "user";
  // the answer of a run that was just being written goes on letting its text out
  const answer = useSmoothText(message.text, mine ? null : message.runId, "where-left");

  // a card answer is a machine written prompt, the folded card already shows it
  if (message.channel === "decision") return null;

  return (
    <article
      ref={feedRow}
      data-message={message.id}
      aria-current={found || undefined}
      className={cn(
        "feed-row flex flex-col gap-1.5",
        mine && "items-end",
        found && "outline-ring rounded-card outline-2 outline-offset-8",
      )}
    >
      <header
        className={cn(
          "text-muted-foreground flex items-center gap-2 text-xs",
          mine && "justify-end",
        )}
      >
        {mine ? (
          <User weight="duotone" className="size-3.5" aria-hidden="true" />
        ) : (
          <Sparkle weight="duotone" className="text-accent-text size-3.5" aria-hidden="true" />
        )}
        <span className="font-medium">
          {mine ? t("you") : message.channel === "task" ? t("backgroundTask") : t("assistant")}
        </span>
        <ChannelIcon channel={message.channel} />
        <time dateTime={message.createdAt.toISOString()} className="text-meta font-mono">
          {format.dateTime(message.createdAt, { hour: "2-digit", minute: "2-digit" })}
        </time>
      </header>
      <ToolList lines={message.tools} running={false} onUndo={onUndo} />
      {message.decisions.map((card) => (
        <DecidedCard key={card.toolCallId} card={card} onUndo={onUndo} />
      ))}
      {message.attachments.length > 0 && <MessageAttachments items={message.attachments} />}
      {message.text !== "" && (
        <div
          className={cn(
            "min-w-0",
            mine && "bg-surface-warm rounded-card rounded-br-small max-w-[85%] px-4 py-2.5",
          )}
        >
          {mine ? (
            <p className={cn("leading-relaxed break-words whitespace-pre-wrap", CHAT_TEXT_CLASS)}>
              {message.text}
            </p>
          ) : (
            <Markdown className={CHAT_TEXT_CLASS}>{answer}</Markdown>
          )}
        </div>
      )}
      {message.queued && (
        <p className="text-muted-foreground flex items-center gap-1.5 text-xs">
          <HourglassMedium weight="duotone" className="size-3.5" aria-hidden="true" />
          {t("queued")}
        </p>
      )}
      {message.fallback && (
        <p className="text-muted-foreground text-xs">
          {t("fallback", { from: message.fallback.from, to: message.fallback.to })}
        </p>
      )}
      {message.usage && <UsageFooter usage={message.usage} />}
      {message.job && <JobFeedback job={message.job} />}
      {(message.text !== "" || message.variant || onRegenerate || onContinue) && (
        <div className="text-muted-foreground flex flex-wrap items-center gap-1">
          {message.text !== "" && <CopyButton text={message.text} />}
          {message.text !== "" && (
            <ModuleSlot
              slot="chat.message.actions"
              props={{ messageId: message.id }}
              componentProps={{ text: message.text }}
              className="contents"
            />
          )}
          {onContinue && (
            <Tooltip content={parts("continueHere")}>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={parts("continueHere")}
                onClick={() => onContinue(message.id)}
              >
                <ArrowBendDownRight weight="regular" />
              </Button>
            </Tooltip>
          )}
          {!mine && message.variant && onVariant && (
            <>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={t("variant.previous")}
                disabled={message.variant.index === 0}
                onClick={() =>
                  message.variant && onVariant(message.variant.groupId, message.variant.index - 1)
                }
              >
                <CaretLeft weight="bold" />
              </Button>
              <span className="font-mono text-xs" aria-live="polite">
                {t("variant.position", {
                  index: message.variant.index + 1,
                  count: message.variant.count,
                })}
              </span>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={t("variant.next")}
                disabled={message.variant.index === message.variant.count - 1}
                onClick={() =>
                  message.variant && onVariant(message.variant.groupId, message.variant.index + 1)
                }
              >
                <CaretRight weight="bold" />
              </Button>
            </>
          )}
          {onRegenerate && (
            <>
              <Tooltip content={t("regenerate")}>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t("regenerate")}
                  onClick={() => onRegenerate()}
                >
                  <ArrowsClockwise weight="regular" />
                </Button>
              </Tooltip>
              <ModelPicker
                size="sm"
                value={null}
                onChange={(model) => model && onRegenerate(model)}
                placeholder={t("regenerateWith")}
                className="border-transparent"
              />
            </>
          )}
        </div>
      )}
    </article>
  );
}

// a streamed answer renders the column on every chunk, the stored rows stay as they were
export const MessageRow = memo(MessageRowView);
