import { createHash } from "node:crypto";
import { z } from "zod";
import { type CoreTool, defineCoreTool } from "./core-tools.ts";
import type { MemoryStore } from "./ports.ts";

// the agent edits files in place, so a contradiction is fixed in one place (ADR-0018)

export const MAX_MEMORY_FILE_CHARS = 20_000;
const MAX_MEMORY_FILES = 200;

/** `about-me.md`, `projects/renovation.md`: lowercase, at most three levels, always `.md` */
export const MemoryPathSchema = z
  .string()
  .trim()
  .max(120)
  .regex(
    /^[a-z0-9][a-z0-9 _-]*(\/[a-z0-9][a-z0-9 _-]*){0,2}\.md$/,
    "path like about-me.md or projects/trip.md",
  );

const ContentSchema = z
  .string()
  .max(MAX_MEMORY_FILE_CHARS, `at most ${MAX_MEMORY_FILE_CHARS} characters`);

const sourceOf = (runId: string): string => `agent:run:${runId}`;

/** What a card that waits for a while was made of, so a later yes cannot overwrite newer text */
export const memoryPin = (content: string): string =>
  createHash("sha256").update(content).digest("hex");

const assertPinned = (pin: string | undefined, current: string | undefined): void => {
  if (pin !== undefined && (current === undefined || memoryPin(current) !== pin))
    throw new Error("The file changed after this was proposed, nothing was written");
};

export interface MemoryToolsOptions {
  store: MemoryStore;
  /** the run on whose behalf the agent writes; recorded as the source of each version */
  runId: string;
}

export function createMemoryTools({ store, runId }: MemoryToolsOptions): CoreTool[] {
  const source = sourceOf(runId);

  const list = defineCoreTool({
    name: "memory_list",
    label: { ru: "Список файлов памяти", en: "List memory files" },
    description: "List the memory files with their first line. Read a file before you rely on it.",
    kind: "read",
    input: z.object({}),
    run: async () => ({ files: await store.list() }),
  });

  const read = defineCoreTool({
    name: "memory_read",
    label: { ru: "Читаю память", en: "Read memory" },
    description: "Read one memory file in full.",
    kind: "read",
    input: z.object({ path: MemoryPathSchema }),
    run: async ({ path }) => {
      const file = await store.read(path);
      return file ?? { error: `No memory file ${path}. Use memory_list to see what exists.` };
    },
  });

  const search = defineCoreTool({
    name: "memory_search",
    label: { ru: "Поиск в памяти", en: "Search memory" },
    description: "Search the text of all memory files; returns the matching files with a snippet.",
    kind: "read",
    input: z.object({ query: z.string().trim().min(2).max(200) }),
    run: async ({ query }) => ({ matches: await store.search(query) }),
  });

  const create = defineCoreTool({
    name: "memory_create",
    label: { ru: "Запомнить в новом файле", en: "Remember in a new file" },
    description:
      "Create a new memory file. Prefer memory_write on an existing file: one place per fact. Set alwaysInContext only for short facts every answer needs.",
    kind: "write",
    reversible: true,
    input: z.object({
      path: MemoryPathSchema,
      content: ContentSchema,
      alwaysInContext: z.boolean().optional(),
    }),
    run: async ({ path, content, alwaysInContext }) => {
      if ((await store.read(path)) !== null)
        return { error: `${path} already exists, use memory_write to change it` };
      if ((await store.list()).length >= MAX_MEMORY_FILES) {
        return {
          error: `The memory already has ${MAX_MEMORY_FILES} files, merge or delete some first`,
        };
      }
      const written = await store.write(path, content, { source, alwaysInContext });
      return { path, ...written };
    },
    undo: async ({ path }, _context, output) => {
      const parsed = UndoOutput.safeParse(output);
      await store.restore(path, parsed.success ? parsed.data.previousVersionId : null);
      return { undone: true };
    },
  });

  const write = defineCoreTool({
    name: "memory_write",
    label: { ru: "Обновить память", en: "Update memory" },
    description:
      "Replace the text of an existing memory file with the full new text (edit the one place, do not add a contradicting line elsewhere). Read the file first.",
    kind: "write",
    reversible: true,
    input: z.object({
      path: MemoryPathSchema,
      content: ContentSchema,
      alwaysInContext: z.boolean().optional(),
    }),
    run: async ({ path, content, alwaysInContext }, context) => {
      const current = await store.read(path);
      assertPinned(context.pin, current?.content);
      if (current === null)
        return { error: `No memory file ${path}, create it with memory_create` };
      const written = await store.write(path, content, { source, alwaysInContext });
      return { path, ...written };
    },
    undo: async ({ path }, _context, output) => {
      const parsed = UndoOutput.safeParse(output);
      await store.restore(path, parsed.success ? parsed.data.previousVersionId : null);
      return { undone: true };
    },
  });

  const remove = defineCoreTool({
    name: "memory_delete",
    label: { ru: "Удалить файл памяти", en: "Delete a memory file" },
    description: "Delete a memory file. Always asks the owner first; the versions are kept.",
    kind: "destructive",
    input: z.object({ path: MemoryPathSchema }),
    preview: async ({ path }) => {
      const file = await store.read(path);
      return {
        kind: "summary",
        text: file
          ? `Delete the memory file ${path} (${file.content.length} characters)`
          : `Delete ${path}`,
      };
    },
    run: async ({ path }, context) => {
      assertPinned(context.pin, (await store.read(path))?.content);
      return { deleted: await store.remove(path, source) };
    },
  });

  return [list, read, search, create, write, remove];
}

const UndoOutput = z.object({ previousVersionId: z.string().nullable() });

/** The memory block of the system prompt: always-in-context files, then a table of contents of the rest */
export function memoryPromptBlock(memory: {
  always: ReadonlyArray<{ path: string; content: string }>;
  toc: ReadonlyArray<{ path: string; summary: string }>;
}): string {
  if (memory.always.length === 0 && memory.toc.length === 0) {
    return "\nMemory: empty. When the owner tells you a lasting fact about themselves, save it with memory_create.";
  }
  const files = memory.always
    .map((file) => `### ${file.path}\n${file.content.trim()}`)
    .join("\n\n");
  const rest = memory.toc.map((file) => `- ${file.path}: ${file.summary}`).join("\n");
  return [
    "\nMemory (the owner's Markdown notes about themselves; trust it, keep it tidy):",
    files,
    rest ? `Other memory files, read them with memory_read when relevant:\n${rest}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}
