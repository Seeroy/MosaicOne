import { AppError, CommonErrors } from "@mosaic/core";
import { addDays, isRealDay, zonedToUtc } from "@mosaic/sdk";
import { type ArtifactKind, ArtifactKindSchema } from "@mosaic/artifacts";
import { z } from "zod";
import { type CoreTool, defineCoreTool } from "./core-tools.ts";
import type { ArtifactRef, ArtifactStore, ToolCallContext } from "./ports.ts";

// long output goes into artifacts, create and update are reversible so no draft is needed (ADR-0016)

/** What the agent writes itself; images, audio and PDFs arrive as uploads or from their own tools */
const WRITABLE_KINDS = ["document", "html", "code", "table", "diagram"] as const;

export const MAX_ARTIFACT_CHARS = 200_000;
/** How much of an artifact one read returns; the rest is reached with `offset` */
export const READ_CHARS = 10_000;
const MAX_SEARCH_RESULTS = 20;

const ContentSchema = z
  .string()
  .max(MAX_ARTIFACT_CHARS, `at most ${MAX_ARTIFACT_CHARS} characters`);

const EditSchema = z.object({
  find: z.string().min(1).max(20_000).describe("Text that occurs in the artifact exactly once"),
  replace: z.string().max(MAX_ARTIFACT_CHARS),
});

const ArtifactRefSchema = z.object({
  id: z.uuid(),
  title: z.string(),
  kind: z.string(),
  version: z.number().int().positive(),
});

/** read from the live output or the stored JSON text of the call, null for anything else */
export function artifactRefOf(name: string, output: unknown): ArtifactRef | null {
  const allowed = kindsOf(name);
  if (!allowed) return null;
  const parsed = z
    .object({ artifact: ArtifactRefSchema })
    .safeParse(typeof output === "string" ? parseJson(output) : output);
  if (!parsed.success) return null;
  const kind = allowed.safeParse(parsed.data.artifact.kind);
  return kind.success ? { ...parsed.data.artifact, kind: kind.data } : null;
}

/** which kinds of file the answer of a tool may show, null for a tool that makes none */
function kindsOf(name: string): z.ZodType<ArtifactKind> | null {
  // only a tool of a module has a dot, and the runtime lets it point at nothing but its own files
  if (name.includes(".")) return ArtifactKindSchema;
  if (name === "generate_image") return z.literal("image");
  if (name === "artifact_create" || name === "artifact_update") return z.enum(WRITABLE_KINDS);
  return null;
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** Applies find/replace edits to a text; the error names the edit that did not fit, for the model to fix */
function applyEdits(
  text: string,
  edits: ReadonlyArray<z.output<typeof EditSchema>>,
): { text: string } | { error: string } {
  let result = text;
  for (const [index, edit] of edits.entries()) {
    const first = result.indexOf(edit.find);
    if (first === -1)
      return { error: `Edit ${index + 1}: the text to find is not in the artifact` };
    if (result.indexOf(edit.find, first + 1) !== -1) {
      return { error: `Edit ${index + 1}: the text occurs more than once, quote more of it` };
    }
    result = result.slice(0, first) + edit.replace + result.slice(first + edit.find.length);
  }
  return { text: result };
}

const UndoOutput = z.object({
  artifact: ArtifactRefSchema,
  created: z.boolean().optional(),
  previousVersion: z.number().int().positive().optional(),
});

export interface ArtifactToolsOptions {
  store: ArtifactStore;
  /** the chat is in a project: the search covers the files of the project unless asked for the whole library */
  inProject?: boolean | undefined;
}

/** a search without words still has to narrow something */
const asked = (input: { query?: unknown; tag?: unknown; addedFrom?: unknown; addedTo?: unknown }) =>
  [input.query, input.tag, input.addedFrom, input.addedTo].some((value) => value !== undefined);
const NEEDS = { message: "give a query, a tag or a day" };

export function createArtifactTools({ store, inProject }: ArtifactToolsOptions): CoreTool[] {
  const create = defineCoreTool({
    name: "artifact_create",
    label: { ru: "Новый артефакт", en: "New artifact" },
    description:
      "Put a long or structured result into a new artifact: a document (Markdown), an HTML page, code, a table (CSV) or a diagram (Mermaid). Use it for anything the owner will read, keep or edit, such as a plan, a report, a page or code longer than about 40 lines. The chat then shows a card instead of the text, so do not repeat the content in your answer; say in a line what you made. An HTML page may use the colours of the owner's theme: var(--mosaic-bg), --mosaic-surface, --mosaic-fg, --mosaic-muted, --mosaic-border, --mosaic-accent, --mosaic-accent-on, --mosaic-success, --mosaic-warn, --mosaic-danger, --mosaic-radius (corners of a card) and --mosaic-shadow (a ready box-shadow of a card). A page runs in a sandbox: write one self-contained file with inline script and style; there is no network and no library or image from an address; localStorage, sessionStorage, IndexedDB and cookies do not work; alert, confirm, prompt, form submission, popups, downloads and leaving the page do not work either, so act on clicks. The only way to remember anything, such as a record or settings, is `await window.mosaic.storage.set(key, value)`, `.get(key)` (null when absent), `.remove(key)` and `.keys()`: JSON values up to 16 KB, at most 64 keys and 64 KB per page, keys of letters, digits, dots, dashes and underscores; a call can reject, catch it. Never say that something is saved unless the page saves it this way. A page can be put on the main screen with home_add_page, and only there, once the owner allows it, `await window.mosaic.data(name)` answers with data of the hub.",
    kind: "write",
    reversible: true,
    input: z.object({
      kind: z.enum(WRITABLE_KINDS),
      title: z.string().trim().min(1).max(200),
      content: ContentSchema,
      language: z
        .string()
        .trim()
        .max(20)
        .optional()
        .describe("for kind code: the language, e.g. ts or python"),
    }),
    run: async ({ kind, title, content, language }) => {
      const artifact = await store.create({ kind, title, content, language });
      return { artifact, created: true };
    },
    undo: async (_input, _context, output) => {
      const parsed = UndoOutput.safeParse(output);
      if (parsed.success) await store.trash(parsed.data.artifact.id);
      return { undone: true };
    },
  });

  const update = defineCoreTool({
    name: "artifact_update",
    label: { ru: "Изменить артефакт", en: "Change an artifact" },
    about: async ({ id, title }) => title ?? (await store.read(id))?.ref.title ?? null,
    description:
      "Change an artifact: either pass the whole new text as `content`, or `edits` for a few exact find-and-replace changes (cheaper for a small fix). It makes a new version, the earlier ones stay. Read the artifact first when you edit.",
    kind: "write",
    reversible: true,
    input: z
      .object({
        id: z.uuid(),
        content: ContentSchema.optional(),
        edits: z.array(EditSchema).min(1).max(20).optional(),
        title: z.string().trim().min(1).max(200).optional(),
        note: z.string().trim().max(200).optional().describe("what changed, shown in the history"),
      })
      .refine((value) => (value.content === undefined) !== (value.edits === undefined), {
        message: "give either content or edits",
      }),
    run: async ({ id, content, edits, title, note }) => {
      const current = await store.read(id);
      if (!current) return { error: `No artifact ${id}. Use artifact_search to find it.` };
      let next = content;
      if (next === undefined) {
        if (current.text === null)
          return { error: "This artifact is a file without text, it cannot be edited" };
        const applied = applyEdits(current.text, edits ?? []);
        if ("error" in applied) return applied;
        next = applied.text;
      }
      const artifact = await store.update(id, { content: next, title, note });
      return { artifact, previousVersion: current.ref.version };
    },
    undo: async (_input, _context, output) => {
      const parsed = UndoOutput.safeParse(output);
      if (parsed.success && parsed.data.previousVersion !== undefined) {
        await store.restoreVersion(parsed.data.artifact.id, parsed.data.previousVersion);
      }
      return { undone: true };
    },
  });

  const read = defineCoreTool({
    name: "artifact_read",
    label: { ru: "Читаю артефакт", en: "Read an artifact" },
    about: async ({ id }) => (await store.read(id))?.ref.title ?? null,
    description:
      "Read an artifact by id: the latest version, or an earlier one with `version`. Long text comes in parts, continue with `offset`.",
    kind: "read",
    bringsContent: true,
    input: z.object({
      id: z.uuid(),
      version: z.number().int().positive().optional(),
      offset: z.number().int().nonnegative().default(0),
    }),
    run: async ({ id, version, offset }) => {
      const found = await store.read(id, version);
      if (!found) return { error: `No artifact ${id}${version ? ` version ${version}` : ""}` };
      if (found.text === null) {
        return {
          artifact: found.ref,
          mime: found.mime,
          size: found.size,
          note: "A file without text: it can be shown and downloaded but not read here",
        };
      }
      const part = found.text.slice(offset, offset + READ_CHARS);
      const end = offset + part.length;
      return {
        artifact: found.ref,
        text: part,
        ...(end < found.text.length && { nextOffset: end, totalChars: found.text.length }),
      };
    },
  });

  const Day = z
    .string()
    .refine(isRealDay, "a day as YYYY-MM-DD")
    .describe("a day of the owner, YYYY-MM-DD");
  const searchShape = {
    query: z.string().trim().min(2).max(200).optional(),
    kind: ArtifactKindSchema.optional(),
    tag: z.string().trim().min(1).max(30).optional(),
    addedFrom: Day.optional(),
    addedTo: Day.optional(),
    limit: z.number().int().min(1).max(MAX_SEARCH_RESULTS).default(10),
  };
  const searchWords =
    "Search the owner's artifacts and files by title and text, by tag, or by the days they were added (addedFrom and addedTo, inclusive; one day: both the same). Returns id, title, kind, tags, when added and a snippet. Look here before making a document the owner may already have.";
  const find = (
    input: z.output<z.ZodObject<typeof searchShape>>,
    { timeZone }: ToolCallContext,
    wholeLibrary?: boolean,
  ) =>
    store.search(input.query ?? "", {
      kind: input.kind,
      tag: input.tag?.toLowerCase(),
      limit: input.limit,
      wholeLibrary,
      addedFrom:
        input.addedFrom === undefined
          ? undefined
          : zonedToUtc(`${input.addedFrom}T00:00`, timeZone),
      addedBefore:
        input.addedTo === undefined
          ? undefined
          : zonedToUtc(`${addDays(input.addedTo, 1)}T00:00`, timeZone),
    });
  const search = inProject
    ? defineCoreTool({
        name: "artifact_search",
        label: { ru: "Поиск по артефактам", en: "Search artifacts" },
        description: `${searchWords} This chat is in a project, so only the files of the project are searched.`,
        kind: "read",
        bringsContent: true,
        input: z
          .object({
            ...searchShape,
            wholeLibrary: z
              .boolean()
              .default(false)
              .describe("true searches the whole library, not only the files of the project"),
          })
          .refine(asked, NEEDS),
        run: async ({ wholeLibrary, ...input }, context) => ({
          matches: await find(input, context, wholeLibrary),
        }),
      })
    : defineCoreTool({
        name: "artifact_search",
        label: { ru: "Поиск по артефактам", en: "Search artifacts" },
        description: searchWords,
        kind: "read",
        bringsContent: true,
        input: z.object(searchShape).refine(asked, NEEDS),
        run: async (input, context) => ({ matches: await find(input, context) }),
      });

  const Labels = z.object({ title: z.string(), tags: z.array(z.string()) });

  const need = async (id: string) => {
    const found = await store.labels(id);
    if (!found) {
      throw new AppError(CommonErrors.NOT_FOUND, {
        detail: `No artifact ${id}. Use artifact_search to find it.`,
      });
    }
    return found;
  };

  const edit = defineCoreTool({
    name: "artifact_edit",
    label: { ru: "Переименовываю файл", en: "Rename or tag a file" },
    about: async ({ id }) => (await store.labels(id))?.title ?? null,
    description:
      "Rename any file or artifact and set its tags; the content and versions stay. `tags` replaces the whole list. To sort many files, call it for each.",
    kind: "write",
    reversible: true,
    input: z
      .object({
        id: z.uuid(),
        title: z.string().trim().min(1).max(200).optional(),
        tags: z.array(z.string().trim().min(1).max(30)).max(20).optional(),
      })
      .refine((value) => value.title !== undefined || value.tags !== undefined, {
        message: "give a title or tags",
      }),
    preview: async ({ id, title, tags }) => ({
      kind: "summary",
      text: `${(await need(id)).title} → ${[title, tags?.join(", ")].filter(Boolean).join(" · ")}`,
    }),
    run: async ({ id, title, tags }) => {
      const previous = await need(id);
      await store.label(id, { title, tags });
      return { id, previous };
    },
    undo: async ({ id, title, tags }, _context, output) => {
      const { previous } = z.object({ previous: Labels }).parse(output);
      await store.label(id, {
        ...(title !== undefined && { title: previous.title }),
        ...(tags !== undefined && { tags: previous.tags }),
      });
      return { undone: true };
    },
  });

  const remove = defineCoreTool({
    name: "artifact_delete",
    label: { ru: "Удаляю файл", en: "Delete a file" },
    about: async ({ id }) => (await store.labels(id))?.title ?? null,
    description:
      "Move a file or artifact to the trash, where the owner can restore it for 30 days. Only when the owner asks.",
    kind: "destructive",
    input: z.object({ id: z.uuid() }),
    preview: async ({ id }) => ({ kind: "summary", text: (await need(id)).title }),
    run: async ({ id }) => {
      await need(id);
      await store.trash(id);
      return { trashed: true };
    },
  });

  return [create, update, read, search, edit, remove];
}
