"use client";

import {
  Archive,
  ArrowCounterClockwise,
  DotsThree,
  DownloadSimple,
  PencilSimple,
  PushPin,
  PushPinSlash,
} from "@phosphor-icons/react";
import { exportConversationOptions } from "@mosaic/api-client";
import { Badge } from "@mosaic/ui/components/ui/badge";
import { buttonVariants } from "@mosaic/ui/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@mosaic/ui/components/ui/dropdown-menu";
import { Input } from "@mosaic/ui/components/ui/input";
import { useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { ModelPicker } from "@/features/ai-settings/ModelPicker";
import { ChatTextMenu } from "@/features/appearance/ChatTextMenu";
import { useThinkingLevels } from "@/features/ai-settings/useThinkingLevels.ts";
import { MODE_ICON, MODES } from "@/features/chats/chat-modes.ts";
import { useConversations } from "@/features/chats/useConversations.ts";
import { MoveToProjectMenu } from "@/features/projects/MoveToProjectMenu";
import { useMoveChat } from "@/features/projects/useMoveChat.ts";
import { toProblem, type Problem } from "@/shared/api/problem";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { saveBlob } from "@/shared/files/save-blob";
import { useUndoToast } from "@/shared/toast/useUndoToast";
import { updateConversation } from "@mosaic/api-client";
import { ChatProjectChip } from "./ChatProjectChip";
import { ThinkingMenuGroup } from "./ThinkingMenuGroup";
import { useMainChatPath } from "@/shared/telegram/useMiniApp";

/** The main conversation can only be exported */
export function ChatHeader({ conversationId }: { conversationId: string }) {
  const t = useTranslations("chats");
  const router = useRouter();
  const mainPath = useMainChatPath();
  const queryClient = useQueryClient();
  const live = useConversations(false);
  const archived = useConversations(true);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [exportProblem, setExportProblem] = useState<Problem | null>(null);
  const offerUndo = useUndoToast();
  const filing = useMoveChat();

  const chat = [...live.conversations, ...archived.conversations].find(
    (item) => item.id === conversationId,
  );
  // without its own model the chat uses thinking levels of the `chat` role provider
  const levels = useThinkingLevels(
    chat ? (chat.model?.providerId ?? chat.project?.model?.providerId ?? null) : undefined,
  );
  if (!chat) return null;
  const Icon = MODE_ICON[chat.mode];
  const main = chat.kind === "main";
  const patch = (body: NonNullable<Parameters<typeof live.update.mutate>[0]["body"]>): void =>
    live.update.mutate({ path: { id: chat.id }, body });

  const save = (): void => {
    const title = draft.trim();
    setEditing(false);
    if (title !== "" && title !== chat.title) patch({ title });
  };

  // the header unmounts with the chat, so await the call instead of per-call callbacks
  const archive = async (): Promise<void> => {
    await live.update.mutateAsync({ path: { id: chat.id }, body: { archived: true } });
    router.push(mainPath);
    offerUndo(t("archivedToast"), () =>
      updateConversation({ path: { id: chat.id }, body: { archived: false }, throwOnError: true }),
    );
  };

  const download = async (): Promise<void> => {
    setExportProblem(null);
    try {
      const file = await queryClient.fetchQuery({
        ...exportConversationOptions({ path: { id: chat.id } }),
        staleTime: 0,
        // a download without the hub fails at once instead of arriving much later
        networkMode: "always",
      });
      saveBlob(new Blob([file.markdown], { type: "text/markdown;charset=utf-8" }), file.fileName);
    } catch (error: unknown) {
      setExportProblem(toProblem(error));
    }
  };

  const refused = live.update.error ?? filing.error;
  const failure = exportProblem ?? (refused ? toProblem(refused) : null);

  return (
    <header className="border-border flex flex-col border-b">
      <div className="flex min-h-10 items-center gap-3 px-3 py-1 sm:min-h-12 sm:px-5 sm:py-2">
        {chat.project && <ChatProjectChip project={chat.project} />}
        {editing ? (
          <Input
            autoFocus
            value={draft}
            maxLength={80}
            aria-label={t("rename")}
            onChange={(event) => setDraft(event.target.value)}
            onBlur={save}
            onKeyDown={(event) => {
              if (event.key === "Enter") save();
              if (event.key === "Escape") setEditing(false);
            }}
            className="max-w-sm"
          />
        ) : (
          <h1 className="truncate text-[15px] font-medium max-lg:sr-only">
            {main ? t("main") : (chat.title ?? t("untitled"))}
          </h1>
        )}
        {!main && (
          <Badge variant="outline" className="shrink-0 gap-1 max-sm:hidden">
            <Icon weight="duotone" aria-hidden="true" />
            {t(`mode.${chat.mode}.name`)}
          </Badge>
        )}
        <div className="ml-auto flex min-w-0 items-center gap-1">
          {!main && (
            <ModelPicker
              size="sm"
              value={chat.model}
              onChange={(model) => patch({ model })}
              noneLabel={chat.project?.model ? t("roleModelProject") : t("roleModel")}
              aria-label={t("model")}
              className="max-w-52"
            />
          )}
          <ChatTextMenu />
          <DropdownMenu>
            <DropdownMenuTrigger
              className={buttonVariants({ variant: "ghost", size: "icon-sm" })}
              aria-label={t("settings")}
            >
              <DotsThree weight="bold" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-64">
              {!main && (
                <>
                  {chat.project ? (
                    <DropdownMenuGroup>
                      <DropdownMenuLabel>{t("inProject")}</DropdownMenuLabel>
                    </DropdownMenuGroup>
                  ) : (
                    <DropdownMenuGroup>
                      <DropdownMenuLabel>{t("modeLabel")}</DropdownMenuLabel>
                      <DropdownMenuRadioGroup
                        value={chat.mode}
                        onValueChange={(value) => {
                          const mode = MODES.find((item) => item === value);
                          if (mode) patch({ mode });
                        }}
                      >
                        {MODES.map((mode) => (
                          <DropdownMenuRadioItem key={mode} value={mode}>
                            {t(`mode.${mode}.name`)}
                          </DropdownMenuRadioItem>
                        ))}
                      </DropdownMenuRadioGroup>
                    </DropdownMenuGroup>
                  )}
                  {chat.mode === "clean" && (
                    <DropdownMenuCheckboxItem
                      checked={chat.webSearch}
                      onCheckedChange={(webSearch) => patch({ webSearch })}
                    >
                      {t("webSearch")}
                    </DropdownMenuCheckboxItem>
                  )}
                  {levels.length > 0 && (
                    <>
                      <DropdownMenuSeparator />
                      <ThinkingMenuGroup
                        levels={levels}
                        value={chat.thinking}
                        onChange={(thinking) => patch({ thinking })}
                      />
                    </>
                  )}
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    onClick={() => {
                      setDraft(chat.title ?? "");
                      setEditing(true);
                    }}
                  >
                    <PencilSimple weight="duotone" />
                    {t("rename")}
                  </DropdownMenuItem>
                  {!chat.archived && (
                    <DropdownMenuItem onClick={() => patch({ pinned: !chat.pinned })}>
                      {chat.pinned ? (
                        <PushPinSlash weight="duotone" />
                      ) : (
                        <PushPin weight="duotone" />
                      )}
                      {chat.pinned ? t("unpin") : t("pin")}
                    </DropdownMenuItem>
                  )}
                  <MoveToProjectMenu
                    current={chat.project?.id ?? null}
                    onMove={(projectId) => filing.move(chat, projectId)}
                  />
                </>
              )}
              <DropdownMenuItem onClick={() => void download()}>
                <DownloadSimple weight="duotone" />
                {t("export")}
              </DropdownMenuItem>
              {!main && (
                <DropdownMenuItem
                  onClick={() => {
                    if (chat.archived) patch({ archived: false });
                    else archive().catch(() => undefined);
                  }}
                >
                  {chat.archived ? (
                    <ArrowCounterClockwise weight="duotone" />
                  ) : (
                    <Archive weight="duotone" />
                  )}
                  {chat.archived ? t("restore") : t("archive")}
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
      {failure && <ProblemNotice problem={failure} className="mx-5 mb-2" />}
    </header>
  );
}
