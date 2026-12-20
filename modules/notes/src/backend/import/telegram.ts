import { z } from "zod";
import { type ArchiveLimits, looksLikeZip, unpack } from "./archive.ts";
import { baseName, FILE_LIMITS, filesOf, folderOf, type ImportFile } from "./files.ts";
import { fingerprint, type ImportItem, type ParsedImport, titled } from "./items.ts";
import { ImportProblem } from "./problem.ts";

export const TELEGRAM_LIMITS: ArchiveLimits = {
  entries: 100_000,
  entryBytes: 100 * 1024 * 1024,
  totalBytes: 100 * 1024 * 1024,
};

const SAVED = "saved_messages";

const Entity = z.object({ type: z.string(), text: z.string(), href: z.string().optional() });

const Message = z.object({
  id: z.number(),
  type: z.string(),
  date: z.string().optional(),
  date_unixtime: z.string().optional(),
  edited_unixtime: z.string().optional(),
  forwarded_from: z.string().nullish(),
  text: z.union([z.string(), z.array(z.union([z.string(), Entity]))]).default(""),
  photo: z.string().optional().catch(""),
  file: z.string().optional().catch(""),
  file_name: z.string().optional().catch(undefined),
});
type Message = z.output<typeof Message>;

const Chat = z.object({ type: z.string(), messages: z.array(z.unknown()) });

/** Telegram Desktop exports either one chat or the whole account with a list of chats */
const Export = z.union([Chat, z.object({ chats: z.object({ list: z.array(z.unknown()) }) })]);

const plain = (text: Message["text"]): string => {
  if (typeof text === "string") return text;
  return text
    .map((part) => {
      if (typeof part === "string") return part;
      // a link hidden behind words would be lost with the formatting
      return part.type === "text_link" && part.href !== undefined
        ? `[${part.text}](${part.href})`
        : part.text;
    })
    .join("");
};

const momentOf = (unixtime: string | undefined, date: string | undefined): Date | null => {
  const seconds = Number(unixtime);
  if (Number.isFinite(seconds) && seconds > 0) return new Date(seconds * 1000);
  const read = date === undefined ? Number.NaN : Date.parse(`${date}Z`);
  return Number.isNaN(read) ? null : new Date(read);
};

/** What a message carries besides its words: paths from the folder of `result.json` */
const pathsOf = (message: Message): string[] =>
  [message.photo, message.file].filter((path) => path !== undefined);

function itemOf(message: Message, files: ImportFile[], now: Date): ImportItem | null {
  const text = plain(message.text);
  const from = message.forwarded_from?.trim();
  // a message that is only a picture or a file is still saved: its name stands in for the title
  const written =
    text.trim() === ""
      ? titled(files[0]?.name ?? "", from ? `— ${from}` : "")
      : titled("", from ? `${text.trim()}\n\n— ${from}` : text);
  if (!written) return null;
  const created = momentOf(message.date_unixtime, message.date) ?? now;
  const moment = message.date_unixtime ?? message.date ?? fingerprint(text);
  return {
    key: `message:${message.id}:${moment}`,
    ...written,
    pinned: false,
    archived: false,
    createdAt: created,
    updatedAt: momentOf(message.edited_unixtime, undefined) ?? created,
    files,
  };
}

/** only "Saved Messages", any other chat holds other people's words and is refused */
function savedMessages(raw: unknown): unknown[] {
  const parsed = Export.safeParse(raw);
  if (!parsed.success) throw new ImportProblem("NOTES_IMPORT_NOTHING");
  const chats =
    "chats" in parsed.data
      ? parsed.data.chats.list.flatMap((chat) => {
          const read = Chat.safeParse(chat);
          return read.success ? [read.data] : [];
        })
      : [parsed.data];
  const saved = chats.filter((chat) => chat.type === SAVED);
  if (saved.length === 0) throw new ImportProblem("NOTES_IMPORT_WRONG_CHAT");
  return saved.flatMap((chat) => chat.messages);
}

/** Reads `result.json`, alone or inside a zip of the export folder */
export function parseTelegram(
  bytes: Uint8Array,
  now: Date,
  limits = TELEGRAM_LIMITS,
  fileLimits = FILE_LIMITS,
): ParsedImport {
  const zipped = looksLikeZip(bytes);
  let json = bytes;
  let folder = "";
  if (zipped) {
    const unpacked = unpack(
      bytes,
      (name) => name === "result.json" || name.endsWith("/result.json"),
      limits,
    );
    if (unpacked.oversized > 0) throw new ImportProblem("NOTES_IMPORT_TOO_LARGE");
    const [first] = unpacked.files;
    if (!first) throw new ImportProblem("NOTES_IMPORT_NOTHING");
    json = first.data;
    folder = folderOf(first.name);
  }
  let raw: unknown;
  try {
    raw = JSON.parse(new TextDecoder().decode(json));
  } catch {
    throw new ImportProblem("NOTES_IMPORT_UNREADABLE");
  }
  const result = { trashed: 0, empty: 0, attachments: 0, lost: 0, broken: 0 };
  const messages: Message[] = [];
  for (const candidate of savedMessages(raw)) {
    const message = Message.safeParse(candidate);
    if (!message.success) result.broken += 1;
    // service lines such as "chat created" are not something the owner saved
    else if (message.data.type === "message") messages.push(message.data);
  }
  const named = new Set(messages.flatMap((message) => pathsOf(message).map((p) => folder + p)));
  const found = zipped ? filesOf(bytes, named, fileLimits) : new Map<string, Uint8Array>();
  const items = new Map<string, ImportItem>();
  for (const message of messages) {
    const paths = pathsOf(message);
    const files = paths.flatMap((path): ImportFile[] => {
      const data = found.get(folder + path);
      if (!data) return [];
      return [{ name: (path === message.file && message.file_name) || baseName(path), data }];
    });
    result.attachments += paths.length;
    result.lost += paths.length - files.length;
    const item = itemOf(message, files, now);
    if (item) items.set(item.key, item);
    else result.empty += 1;
  }
  if (items.size === 0) throw new ImportProblem("NOTES_IMPORT_NOTHING");
  return { items: [...items.values()], ...result };
}
