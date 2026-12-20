"use client";

import { Microphone, NotePencil, PaperPlaneTilt, Paperclip, Stop } from "@phosphor-icons/react";
import { type ModuleCommand, listAiRolesOptions } from "@mosaic/api-client";
import { cn } from "@mosaic/ui/lib/utils";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { type ClipboardEvent, type KeyboardEvent, useEffect, useRef } from "react";
import { CHAT_TEXT_CLASS } from "@/features/appearance/chat-text.ts";
import { useChatTextSize } from "@/features/appearance/useChatTextSize.ts";
import { CommandDialog } from "@/features/module-commands/CommandDialog";
import { type TypedCommand, typedCommand } from "@/features/module-commands/command-text.ts";
import { SlashMenu } from "@/features/module-commands/SlashMenu";
import { useCommandRun } from "@/features/module-commands/useCommandRun.ts";
import { useModuleCommands } from "@/features/module-commands/useModuleCommands.ts";
import { useSlashMenu } from "@/features/module-commands/useSlashMenu.ts";
import { AttachmentChips } from "./AttachmentChips";
import { CaptureBar } from "./CaptureBar";
import { ComposerButton } from "./ComposerButton";
import { useCaptureMode } from "./useCaptureMode.ts";
import type { Attachments } from "./useAttachments.ts";
import { useDictation } from "./useDictation.ts";
import { useDraft } from "./useDraft.ts";

const MAX_ROWS = 8;

/** Files are uploaded at once, voice recordings are not kept */
export function Composer({
  conversationId,
  attachments,
  running,
  onSend,
  onStop,
  onNewPart,
  compact = false,
}: {
  conversationId: string;
  /** owned by the column, which also takes dropped files */
  attachments: Attachments;
  running: boolean;
  /** `restore` brings back text and files if the owner declines to send */
  onSend: (text: string, attachmentIds: string[], restore: () => void) => void;
  onStop: () => void;
  /** set in the main conversation when there is a talk to leave behind */
  onNewPart?: (() => void) | undefined;
  compact?: boolean;
}) {
  const t = useTranslations("chat");
  const parts = useTranslations("conversationParts.part");
  const [text, setText] = useDraft(conversationId);
  const textSize = useChatTextSize().size;
  const { files, setFiles, add, remove } = attachments;
  const field = useRef<HTMLTextAreaElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const captureItems = useCaptureMode(conversationId);
  const roles = useQuery(listAiRolesOptions());
  // the owner reads and may fix the words before sending
  const voice = useDictation((heard) => {
    setText((current) => (current.trim() === "" ? heard : `${current.trimEnd()} ${heard}`));
    field.current?.focus();
  });

  // grows up to eight rows, then scrolls
  useEffect(() => {
    const element = field.current;
    if (!element) return;
    // a wrapping placeholder counts into scrollHeight, so skip an empty field
    element.style.height = "";
    if (text === "") return;
    element.style.height = "auto";
    const style = getComputedStyle(element);
    const line = Number.parseFloat(style.lineHeight) || 22;
    const padding = Number.parseFloat(style.paddingTop) + Number.parseFloat(style.paddingBottom);
    element.style.height = `${Math.min(element.scrollHeight, line * MAX_ROWS + padding)}px`;
  }, [text, textSize]);

  // no model can read images: no vision in the chat model and no vision role
  const roleList = roles.data?.roles;
  const blind =
    roleList !== undefined &&
    files.some((item) => item.preview !== null) &&
    roleList.find((role) => role.role === "chat")?.effective.vision !== true &&
    !roleList.some((role) => role.role === "vision");
  const ready = files.filter((item) => item.state === "ready");
  const busyUploading = files.some((item) => item.state === "uploading");
  // without a model plain text is saved by the buttons below, not sent
  const capturing = captureItems.length > 0 && files.length === 0;
  const canSend =
    !capturing &&
    (text.trim() !== "" || ready.length > 0) &&
    !busyUploading &&
    voice.state === "idle";

  const commands = useModuleCommands();
  const runner = useCommandRun();
  const pick = (command: ModuleCommand): void => {
    setText(`/${command.command} `);
    field.current?.focus();
  };
  const menu = useSlashMenu({ text, commands, onPick: pick });
  const typed = files.length === 0 ? typedCommand(text) : null;
  const known = typed !== null && commands.some((item) => item.command === typed.command);
  // a command needs no model and no free turn; other words after a slash are asked about only when idle
  const command = typed !== null && (known || !running) ? typed : null;

  const send = (): void => {
    onSend(
      text.trim(),
      ready.flatMap((item) => (item.id ? [item.id] : [])),
      () => {
        setText(text);
        setFiles(files);
      },
    );
    setText("");
    setFiles([]);
  };

  const runCommand = async (wanted: TypedCommand): Promise<void> => {
    const written = text;
    const end = await runner.run(wanted);
    if (end === "failed") return;
    if (end === "done") {
      // words typed while it ran stay
      setText((current) => (current === written ? "" : current));
      return;
    }
    // no module has it, so it is an ordinary message, as in the bot
    if (!capturing && !running) send();
    else runner.refuse(wanted, { code: "NOT_FOUND" });
  };

  const submit = (): void => {
    if (command !== null) void runCommand(command);
    else if (canSend && !running) send();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>): void => {
    if (menu.onKeyDown(event)) return;
    // skip Enter during IME composition, or a half typed word gets sent
    const sends = !capturing || command !== null;
    if (event.key === "Enter" && sends && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      submit();
    }
  };

  const onPaste = (event: ClipboardEvent<HTMLTextAreaElement>): void => {
    const pasted = [...event.clipboardData.files];
    if (pasted.length === 0) return;
    event.preventDefault();
    add(pasted);
  };

  const placeholder = compact && capturing ? t("capture.placeholder") : t("placeholder");
  const capture =
    capturing && !known ? (
      <CaptureBar
        conversationId={conversationId}
        items={captureItems}
        text={text}
        compact={compact}
        onSaved={() => setText("")}
      />
    ) : null;

  return (
    <div className="relative flex flex-col gap-2">
      <SlashMenu menu={menu} onPick={pick} />
      <div
        data-tour="composer"
        className="bg-surface-warm border-border-strong focus-within:border-ring flex flex-col gap-2 rounded-[26px] border p-1 shadow-(--elev-card) transition-colors"
      >
        {files.length > 0 && <AttachmentChips files={files} onRemove={remove} />}
        <div className="flex items-end gap-1">
          <input
            ref={picker}
            type="file"
            multiple
            hidden
            onChange={(event) => {
              add([...(event.target.files ?? [])]);
              // lets the same file be picked again
              event.target.value = "";
            }}
          />
          <ComposerButton label={t("attach.add")} onClick={() => picker.current?.click()}>
            <Paperclip />
          </ComposerButton>
          {onNewPart && !running && (
            <ComposerButton label={parts("start")} onClick={onNewPart}>
              <NotePencil />
            </ComposerButton>
          )}
          <textarea
            ref={field}
            value={text}
            rows={1}
            placeholder={placeholder}
            aria-label={placeholder}
            aria-autocomplete="list"
            aria-controls={menu.open ? menu.listId : undefined}
            aria-activedescendant={menu.open ? menu.optionId(menu.active) : undefined}
            onFocus={menu.onFocus}
            onBlur={menu.onBlur}
            onChange={(event) => setText(event.target.value)}
            onKeyDown={onKeyDown}
            onPaste={onPaste}
            // under 16px iOS zooms into the field, so override the smaller size
            className={cn(
              "placeholder:text-meta placeholder:truncate max-h-[50dvh] min-h-10 min-w-0 flex-1 resize-none bg-transparent px-1.5 outline-none",
              "py-[max(0.375rem,calc((2.5rem-1.4667em)/2))] leading-[1.4667em]",
              CHAT_TEXT_CLASS,
              "max-sm:text-[length:max(16px,var(--chat-text))]!",
            )}
          />
          {voice.available && !running && (
            <ComposerButton
              variant={voice.state === "recording" ? "primary" : "ghost"}
              label={voice.state === "recording" ? t("voice.stop") : t("voice.start")}
              loading={voice.state === "transcribing"}
              aria-pressed={voice.state === "recording"}
              onClick={voice.toggle}
            >
              {voice.state === "recording" ? <Stop weight="fill" /> : <Microphone />}
            </ComposerButton>
          )}
          {running ? (
            <ComposerButton variant="secondary" label={t("stop")} onClick={onStop}>
              <Stop weight="fill" />
            </ComposerButton>
          ) : compact && capture ? (
            capture
          ) : (
            <ComposerButton
              variant="primary"
              label={t("send")}
              className="text-primary-foreground hover:text-primary-foreground shadow-none"
              disabled={command === null ? !canSend : capturing && !known}
              loading={runner.busy}
              onClick={submit}
            >
              <PaperPlaneTilt weight="fill" />
            </ComposerButton>
          )}
        </div>
      </div>
      {!compact && capture}
      {blind && (
        <p className="text-muted-foreground px-1 text-xs" role="status">
          {t("attach.noVision")}
        </p>
      )}
      {voice.state === "recording" && (
        <p className="text-accent-text px-1 text-xs" role="status">
          {t("voice.recording")}
        </p>
      )}
      {voice.problem !== null && (
        <p className="text-destructive px-1 text-xs" role="alert">
          {voice.problem}
        </p>
      )}
      <CommandDialog runner={runner} />
    </div>
  );
}
