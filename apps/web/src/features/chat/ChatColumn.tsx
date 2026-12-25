"use client";

import { FileDropOverlay } from "@/shared/drop/FileDropOverlay";
import { useFileDrop } from "@/shared/drop/useFileDrop";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { Button } from "@mosaic/ui/components/ui/button";
import { SlidersHorizontal } from "@phosphor-icons/react";
import { PAGE_LINK } from "@/shared/navigation/transitions";
import { useStableCallback } from "@/shared/hooks/useStableCallback";
import { isAppPath } from "@/shared/navigation/app-path";
import { ModuleSlot } from "@/shared/modules/ModuleSlot";
import { useMiniApp } from "@/shared/telegram/useMiniApp";
import { MarkdownNavigationContext } from "@mosaic/ui/components/chat/markdown-link";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { Fragment, useCallback, useId, useMemo, useState } from "react";
import { useChatTextSize } from "../appearance/useChatTextSize";
import { ChatAsks } from "../asks/ChatAsks";
import { BackgroundButton } from "../background-tasks/BackgroundButton";
import { TaskBar } from "../background-tasks/TaskBar";
import { AiUnavailableNotice } from "./AiUnavailableNotice";
import { ChatEmpty } from "./ChatEmpty";
import { ChatHeader } from "./ChatHeader";
import type { ChatProps } from "./ChatScreen";
import { Composer } from "./Composer";
import { ConfirmationMenu } from "./ConfirmationMenu";
import { ContextMeter } from "./ContextMeter";
import { LatestButton } from "./LatestButton";
import { LiveAnswer } from "./LiveAnswer";
import { MessageRow } from "./MessageRow";
import { OverLimitDialog } from "./OverLimitDialog";
import { PartDivider } from "./PartDivider";
import { PendingCards } from "./PendingCards";
import { DraftsButton } from "./DraftsButton";
import { dividersOf } from "./parts";
import { PlanFloat } from "./PlanFloat";
import { RetryNotice } from "./RetryNotice";
import { SeenScreenChip } from "./SeenScreenChip";
import { ThinkingIndicator } from "./ThinkingIndicator";
import { ToolList } from "./ToolList";
import { UsageFooter } from "./UsageFooter";
import { useAttachments } from "./useAttachments";
import { useChat } from "./useChat";
import { useDraftGroups } from "./useDraftGroups";
import { useDraftMainButton } from "./useDraftMainButton";
import { useMarkRead } from "./useMarkRead";
import { useStickToEnd } from "./useStickToEnd";
import { useThemeRefresh } from "./useThemeRefresh";
import { ViewActionsProvider } from "./ViewBlock";

export function ChatColumn({ conversationId, screen }: ChatProps) {
  const t = useTranslations("chat");
  const common = useTranslations("common");
  const router = useRouter();
  const chat = useChat(conversationId);
  useMarkRead(conversationId);
  const attachments = useAttachments(conversationId);
  const drop = useFileDrop(attachments.add);
  const textSize = useChatTextSize().size;
  useThemeRefresh([
    ...chat.messages.flatMap((message) => message.tools),
    ...(chat.live?.tools ?? []),
  ]);
  const { end, scroller, content, onScroll } = useStickToEnd(chat, textSize);

  const undo = useStableCallback(chat.undo);
  const selectVariant = useStableCallback(chat.selectVariant);
  const regenerate = useStableCallback(chat.regenerate);
  const continueFrom = useStableCallback(chat.parts.continueFrom);
  const ask = useStableCallback(chat.send);
  const runViewAction = useStableCallback(chat.runViewAction);
  // views inside the rows read this, so it must not change with every chunk either
  const viewActions = useMemo(() => ({ ask, run: runViewAction }), [ask, runViewAction]);
  const openRecord = useCallback(
    (path: string) => {
      if (isAppPath(path)) router.push(path, { transitionTypes: PAGE_LINK });
    },
    [router],
  );

  const live = chat.live;
  const empty = !chat.loading && chat.messages.length === 0 && live === null;
  const failed =
    live?.finalStatus === "failed" || live?.finalStatus === "interrupted" ? live.error : null;
  const retry = live?.retry ?? null;
  const streaming =
    live !== null && live.phase !== "finished" && live.text === "" && retry === null;
  // once the run's answer is in history, take tools and cost from there, not twice
  const stored =
    live !== null &&
    chat.messages.some((message) => message.role === "assistant" && message.runId === live.runId);
  const pendingPlan = chat.cards.find((card) => card.kind === "plan");

  const inMiniApp = useMiniApp() !== null;
  const phone = useMediaQuery("(width < 640px)");
  const compact = phone || inMiniApp;
  const actionId = useId();
  const [expanded, setExpanded] = useState<string | null>(null);
  const showingActions = expanded === conversationId;
  const moduleActions = (
    <ModuleSlot slot="chat.composer" props={{ conversationId }} className="flex flex-wrap gap-2" />
  );
  const chatActions = (
    <>
      <ConfirmationMenu conversationId={conversationId} />
      <BackgroundButton conversationId={conversationId} />
    </>
  );
  const groups = useDraftGroups(chat.cards);
  const draftId = useDraftMainButton(chat, groups);

  const drafts = chat.cards.filter((card) => card.kind === "write").length;
  const lastAssistantId = chat.messages.findLast((message) => message.role === "assistant")?.id;
  const talk = chat.talk;
  const dividers = dividersOf(chat.messages, talk, chat.hasNewer);
  // messages in the queue stand below the answer that is being written before them
  const answered = chat.messages.filter((message) => !message.queued);
  const waiting = chat.messages.filter((message) => message.queued);

  return (
    <MarkdownNavigationContext value={openRecord}>
      <ViewActionsProvider value={viewActions}>
        <div
          data-chat-text={textSize}
          className="relative flex h-full min-h-0 flex-col"
          {...drop.handlers}
        >
          {drop.over && <FileDropOverlay title={t("attach.drop")} hint={t("attach.dropHint")} />}
          <ChatHeader conversationId={conversationId} />
          <div className="relative flex min-h-0 flex-1 flex-col">
            {chat.plan && !pendingPlan && (
              <PlanFloat steps={chat.plan} running={chat.running} onDismiss={chat.dismissPlan} />
            )}
            <div
              ref={scroller}
              onScroll={onScroll}
              className="relative min-h-0 flex-1 overflow-y-auto"
            >
              <div
                ref={content}
                className="mx-auto flex w-full max-w-[760px] flex-col gap-4 px-3 py-3 sm:gap-6 sm:px-5 sm:py-6"
              >
                {empty && <ChatEmpty />}

                {answered.map((message) => {
                  const divider = dividers.above.get(message.id);
                  // a row made only for a card has no stored message to continue from
                  const older =
                    talk !== null &&
                    message.partId !== talk.currentPartId &&
                    !message.id.startsWith("run:");
                  return (
                    <Fragment key={message.id}>
                      {divider && <PartDivider divider={divider} onRejoin={chat.parts.rejoin} />}
                      <MessageRow
                        message={message}
                        found={message.id === chat.target}
                        onUndo={undo}
                        onVariant={selectVariant}
                        onRegenerate={
                          chat.canRegenerate && message.id === lastAssistantId
                            ? regenerate
                            : undefined
                        }
                        onContinue={older && !chat.running ? continueFrom : undefined}
                      />
                    </Fragment>
                  );
                })}
                {dividers.end && (
                  <PartDivider divider={dividers.end} onRejoin={chat.parts.rejoin} />
                )}

                {live && !stored && (
                  <ToolList lines={live.tools} running={chat.running} onUndo={chat.undo} />
                )}

                {live && live.text !== "" && live.phase !== "finished" && (
                  <LiveAnswer text={live.text} runId={live.runId} />
                )}

                {streaming && <ThinkingIndicator reasoning={live.thinking} />}
                {retry && <RetryNotice retry={retry} onStop={chat.stop} />}

                <PendingCards
                  chat={chat}
                  groups={groups}
                  mainButtonId={inMiniApp ? draftId : null}
                />

                {live?.usage && !chat.running && !stored && <UsageFooter usage={live.usage} />}

                {failed && (
                  <ProblemNotice
                    problem={failed}
                    actionLabel={
                      failed.code === "AI_NOT_CONFIGURED" ? t("configure") : common("retry")
                    }
                    onAction={
                      failed.code === "AI_NOT_CONFIGURED"
                        ? () => router.push("/settings/models")
                        : chat.retry
                    }
                  />
                )}
                {chat.problem && (
                  <ProblemNotice
                    problem={chat.problem}
                    actionLabel={common("retry")}
                    onAction={chat.retry}
                  />
                )}
                {waiting.map((message) => (
                  <MessageRow
                    key={message.id}
                    message={message}
                    found={message.id === chat.target}
                    onUndo={undo}
                  />
                ))}
                <div ref={end} />
              </div>
            </div>
          </div>

          <div className="px-2.5 pt-1 pb-2 sm:px-5 sm:pb-4">
            <div className="mx-auto flex w-full max-w-[760px] flex-col gap-1.5 sm:gap-2">
              <AiUnavailableNotice compact={compact} />
              <TaskBar conversationId={conversationId} />
              <ChatAsks running={chat.running} />
              {compact ? (
                <div
                  id={actionId}
                  hidden={!showingActions}
                  className="bg-surface-solid border-border max-h-[35dvh] space-y-2 overflow-y-auto rounded-control border p-2"
                >
                  {moduleActions}
                  <div className="flex flex-wrap items-center gap-2">
                    {chatActions}
                    <ContextMeter conversationId={conversationId} />
                  </div>
                </div>
              ) : (
                moduleActions
              )}
              {screen && <SeenScreenChip label={screen.label} onRemove={screen.dismiss} />}
              <Composer
                compact={compact}
                conversationId={conversationId}
                attachments={attachments}
                running={chat.running}
                onSend={(text, attachmentIds, restore) =>
                  chat.send(text, attachmentIds, screen?.path, restore)
                }
                onStop={chat.stop}
                onNewPart={
                  // an empty part is new already
                  talk !== null &&
                  chat.messages.length > 0 &&
                  (chat.hasNewer || chat.messages.at(-1)?.partId === talk.currentPartId)
                    ? chat.parts.start
                    : undefined
                }
              />
              <div className="flex min-h-7 flex-wrap items-center gap-x-3 gap-y-1 px-1">
                {compact ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="min-h-11"
                    aria-controls={actionId}
                    aria-expanded={showingActions}
                    onClick={() => setExpanded(showingActions ? null : conversationId)}
                  >
                    <SlidersHorizontal weight="duotone" aria-hidden="true" />
                    {t("composerActions")}
                  </Button>
                ) : (
                  chatActions
                )}
                {chat.hasNewer && <LatestButton onClick={chat.showLatest} />}
                {drafts > 0 && <DraftsButton count={drafts} end={end} />}
                {!compact && <ContextMeter conversationId={conversationId} />}
              </div>
            </div>
          </div>
        </div>
        {/* screen readers get the answer once, when complete */}
        <p className="sr-only" aria-live="polite">
          {live?.finalStatus === "completed" ? live.text : ""}
        </p>
        <OverLimitDialog prompt={chat.overLimit} />
      </ViewActionsProvider>
    </MarkdownNavigationContext>
  );
}
