import type { Context } from "grammy";
import type { MediaOutcome } from "../ports/chat.ts";
import type { FetchedForward, ForwardedItem } from "../ports/forwards.ts";
import { format } from "../texts.ts";
import { fetchFile } from "./incoming.ts";
import { afterRun } from "./outcomes.ts";
import type { ChatScope } from "./scope.ts";
import { whileHearing } from "./hearing.ts";

/** the most files one message of the agent takes */
const FILE_LIMIT = 6;

/** Downloads the files of forwarded messages; null with the reply already sent when one cannot be had */
export async function fetchForward(
  scope: ChatScope,
  ctx: Context,
  items: readonly ForwardedItem[],
): Promise<FetchedForward | null> {
  const ordered = items.toSorted((left, right) => left.messageId - right.messageId);
  const withFiles = ordered.filter((item) => item.file);
  if (withFiles.length > FILE_LIMIT)
    await ctx.reply(format(scope.texts.albumTrimmed, { n: String(FILE_LIMIT) }));
  const files: FetchedForward["files"][number][] = [];
  for (const { file } of withFiles.slice(0, FILE_LIMIT)) {
    if (!file) continue;
    const bytes = await fetchFile(scope, ctx, file.id);
    if (bytes === null) return null;
    files.push({ fileName: file.name, mime: file.mime, bytes });
  }
  const speech: FetchedForward["speech"][number][] = [];
  for (const { speech: said, text } of ordered) {
    if (!said) continue;
    const bytes = await fetchFile(scope, ctx, said.id);
    if (bytes === null) return null;
    speech.push({
      audio: { fileName: said.name, mime: said.mime, bytes },
      telegramFileId: said.id,
      durationSeconds: said.seconds,
      ...(text !== "" && { caption: text }),
    });
  }
  const text = ordered
    .filter((item) => !item.speech)
    .map((item) => item.text)
    .filter(Boolean)
    .join("\n\n");
  return { text, files, speech };
}

/** Hands the forwarded words to the agent as data; false when nothing of it was taken */
export async function readForward(
  scope: ChatScope,
  ctx: Context,
  telegramId: bigint,
  { text, files, speech }: FetchedForward,
): Promise<boolean> {
  const chatId = ctx.chat?.id;
  if (chatId === undefined) return false;
  const { chat } = scope;
  const sends: Array<() => Promise<MediaOutcome>> = speech.map(
    ({ caption, ...said }) =>
      () =>
        whileHearing(scope, ctx, said.durationSeconds, () =>
          chat.sendVoice(telegramId, {
            ...said,
            ...(caption !== undefined && { caption }),
            forwarded: true,
          }),
        ),
  );
  if (files.length > 0)
    sends.unshift(() => chat.sendFiles(telegramId, { text, files, forwarded: true }));
  else if (text !== "") sends.unshift(() => chat.send(telegramId, text, { forwarded: true }));
  let taken = false;
  for (const send of sends) {
    const outcome = await send();
    await afterRun(scope, ctx, chatId, telegramId, outcome, {
      ...(text !== "" && { source: text }),
    });
    taken ||= outcome.kind !== "busy" && outcome.kind !== "rejected";
  }
  return taken;
}
