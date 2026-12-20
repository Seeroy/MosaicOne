import { z } from "zod";
import { type ArchiveLimits, looksLikeZip, unpack } from "./archive.ts";
import { baseName, FILE_LIMITS, filesOf, folderOf, type ImportFile } from "./files.ts";
import { fingerprint, type ImportItem, type ParsedImport, titled } from "./items.ts";
import { ImportProblem } from "./problem.ts";

export const KEEP_LIMITS: ArchiveLimits = {
  entries: 50_000,
  entryBytes: 2 * 1024 * 1024,
  totalBytes: 200 * 1024 * 1024,
};

const Micros = z.number().nonnegative();

/** One note of Google Keep as Takeout writes it */
const KeepNote = z
  .object({
    title: z.string().default(""),
    textContent: z.string().optional(),
    listContent: z
      .array(z.object({ text: z.string().default(""), isChecked: z.boolean().default(false) }))
      .optional(),
    labels: z.array(z.object({ name: z.string() })).default([]),
    annotations: z.array(z.object({ url: z.string().optional() })).default([]),
    attachments: z.array(z.object({ filePath: z.string().optional() }).catch({})).default([]),
    isPinned: z.boolean().default(false),
    isArchived: z.boolean().default(false),
    isTrashed: z.boolean().default(false),
    createdTimestampUsec: Micros.optional(),
    userEditedTimestampUsec: Micros.optional(),
  })
  // other products of a Takeout write JSON too: a Keep note always says when it was edited or made
  .refine(
    (note) => note.createdTimestampUsec !== undefined || note.userEditedTimestampUsec !== undefined,
  );

type KeepNote = z.output<typeof KeepNote>;

const dateOf = (micros: number | undefined): Date | null =>
  micros === undefined || micros === 0 ? null : new Date(Math.floor(micros / 1000));

const hashtag = (label: string): string => `#${label.trim().replace(/\s+/g, "_")}`;

/** The text of a note with its check list, the links Keep showed under it and its labels as hashtags */
function textOf(note: KeepNote): string {
  const parts = [note.textContent ?? ""];
  if (note.listContent) {
    parts.push(
      note.listContent.map((item) => `- [${item.isChecked ? "x" : " "}] ${item.text}`).join("\n"),
    );
  }
  const written = parts.join("\n");
  const links = note.annotations.flatMap((annotation) =>
    annotation.url !== undefined && !written.includes(annotation.url) ? [annotation.url] : [],
  );
  return [
    ...parts,
    [...new Set(links)].join("\n"),
    note.labels.map((label) => hashtag(label.name)).join(" "),
  ]
    .filter((part) => part.trim() !== "")
    .join("\n\n");
}

/** Takeout writes the files of a note next to its JSON, and is known to mix up `.jpg` and `.jpeg` */
const candidates = (jsonName: string, filePath: string): string[] => {
  const path = `${folderOf(jsonName)}${baseName(filePath)}`;
  return [path, path.replace(/\.jpeg$/i, ".jpg"), path.replace(/\.jpg$/i, ".jpeg")];
};

function itemOf(note: KeepNote, files: ImportFile[], now: Date): ImportItem | null {
  // a note that is only a picture is still a note: the file stands in for the title
  const written = titled(note.title, textOf(note)) ?? titled(files[0]?.name ?? "", "");
  if (!written) return null;
  const updated = dateOf(note.userEditedTimestampUsec);
  const created = dateOf(note.createdTimestampUsec) ?? updated ?? now;
  return {
    key:
      note.createdTimestampUsec === undefined || note.createdTimestampUsec === 0
        ? `hash:${fingerprint(written.title, written.body)}`
        : `created:${note.createdTimestampUsec}`,
    ...written,
    pinned: note.isPinned,
    archived: note.isArchived,
    createdAt: created,
    updatedAt: updated ?? created,
    files,
  };
}

const decode = (data: Uint8Array): unknown => JSON.parse(new TextDecoder().decode(data));

/** Reads a Takeout archive with Keep inside, or the JSON file of a single note */
export function parseKeep(
  bytes: Uint8Array,
  now: Date,
  limits = KEEP_LIMITS,
  fileLimits = FILE_LIMITS,
): ParsedImport {
  const zipped = looksLikeZip(bytes);
  const unpacked = zipped
    ? unpack(bytes, (name) => name.toLowerCase().endsWith(".json"), limits)
    : { files: [{ name: "note.json", data: bytes }], oversized: 0 };
  const result = { trashed: 0, empty: 0, attachments: 0, lost: 0, broken: unpacked.oversized };
  const kept: Array<{ note: KeepNote; jsonName: string }> = [];
  let recognised = 0;
  for (const file of unpacked.files) {
    let raw: unknown;
    try {
      raw = decode(file.data);
    } catch {
      result.broken += 1;
      continue;
    }
    const note = KeepNote.safeParse(raw);
    if (!note.success) continue;
    recognised += 1;
    if (note.data.isTrashed) result.trashed += 1;
    else kept.push({ note: note.data, jsonName: file.name });
  }
  if (recognised === 0) throw new ImportProblem("NOTES_IMPORT_NOTHING");
  const named = new Set(
    kept.flatMap(({ note, jsonName }) =>
      note.attachments.flatMap(({ filePath }) =>
        filePath === undefined ? [] : candidates(jsonName, filePath),
      ),
    ),
  );
  const found = zipped ? filesOf(bytes, named, fileLimits) : new Map<string, Uint8Array>();
  const items = new Map<string, ImportItem>();
  for (const { note, jsonName } of kept) {
    const files = note.attachments.flatMap(({ filePath }): ImportFile[] => {
      if (filePath === undefined) return [];
      for (const path of candidates(jsonName, filePath)) {
        const data = found.get(path);
        if (data) return [{ name: baseName(path), data }];
      }
      return [];
    });
    result.attachments += note.attachments.length;
    result.lost += note.attachments.length - files.length;
    const item = itemOf(note, files, now);
    if (item) items.set(item.key, item);
    else result.empty += 1;
  }
  return { items: [...items.values()], ...result };
}
