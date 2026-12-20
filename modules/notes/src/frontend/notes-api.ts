import { z } from "zod";

const NoteSummarySchema = z.object({
  id: z.uuid(),
  title: z.string(),
  snippet: z.string(),
  preview: z.string().optional(),
  pinned: z.boolean(),
  tags: z.array(z.string()),
  archived: z.boolean(),
  updatedAt: z.string(),
});

export const NoteSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  body: z.string(),
  pinned: z.boolean(),
  tags: z.array(z.string()),
  archived: z.boolean(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const AttachmentListSchema = z.object({
  attachments: z.array(z.object({ artifactId: z.uuid(), name: z.string() })),
});
export const NoteListSchema = z.object({ notes: z.array(NoteSummarySchema) });
/** the way back to the record of another module the note was written for */
export const NoteSourceSchema = z.object({
  source: z.object({ label: z.string(), path: z.string() }).nullable(),
});
export const DeletedSchema = z.object({ deleted: z.boolean() });

export type NoteSummary = z.output<typeof NoteSummarySchema>;
export type Note = z.output<typeof NoteSchema>;

const NAME_LENGTH = 80;

/** The name of a note saved without one: the first line of its text, without the marks of Markdown */
export function titleOf(title: string, body: string): string {
  if (title.trim() !== "") return title.trim();
  const first = body.split("\n").find((line) => line.trim() !== "") ?? "";
  return first
    .replace(/^[\s#>*-]+(\[[ x]\]\s*)?/, "")
    .slice(0, NAME_LENGTH)
    .trim();
}

const midnight = (value: Date): number => new Date(value).setHours(0, 0, 0, 0);

/** "today, 18:05" or "3 Dec, 17:20" in the language of the page */
export function when(iso: string): string {
  const language = document.documentElement.lang || "ru";
  const date = new Date(iso);
  const days = Math.round((midnight(date) - midnight(new Date())) / 86_400_000);
  const day =
    days === 0 || days === -1
      ? new Intl.RelativeTimeFormat(language, { numeric: "auto" }).format(days, "day")
      : new Intl.DateTimeFormat(language, { day: "numeric", month: "short" }).format(date);
  const time = new Intl.DateTimeFormat(language, { hour: "2-digit", minute: "2-digit" });
  return `${day} · ${time.format(date)}`;
}
