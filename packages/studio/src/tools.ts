import { type CoreTool, defineCoreTool, grouped } from "@mosaic/agent";
import { reviewPermissions } from "@mosaic/module-runtime";
import { z } from "zod";
import { MAX_FILE_CHARS, MAX_FILES, moduleIdOf, NAME, slugOf } from "./draft-files.ts";
import { DraftError, type ModuleDrafts } from "./drafts.ts";

export interface InstalledState {
  version: string;
  status: string;
  lastError: string | null;
}

interface InstallRequestPorts {
  /** keeps the build and asks the administrator in Telegram and on the web; nothing installs before their yes */
  ask(input: { userId: string; name: string; archive: Uint8Array }): Promise<{
    id: string;
    expiresAt: Date;
  }>;
  /** false when the request was answered already */
  withdraw(userId: string, requestId: string): Promise<boolean>;
}

export interface StudioPorts {
  drafts: ModuleDrafts;
  /** what the hub says about the installed module of a draft, so its author can read why it broke */
  installed(slug: string): Promise<InstalledState | undefined>;
  installRequests: InstallRequestPorts;
}

const Name = z.string().regex(NAME).describe("short name of the module, such as habits");
const Written = z.object({ revision: z.string() });
const Asked = z.object({ requestId: z.string() });

/** A mistake the author can fix goes back to the model as text; anything else is a failure of the hub */
async function fixable<T>(work: () => Promise<T>): Promise<T | { error: string }> {
  try {
    return await work();
  } catch (error: unknown) {
    if (error instanceof DraftError) return { error: error.message };
    throw error;
  }
}

/** Writing modules by description (ADR-0046): the agent drafts and builds, only the owner installs */
export function createStudioTools({ drafts, installed, installRequests }: StudioPorts): CoreTool[] {
  const stateOf = async (userId: string, name: string): Promise<Record<string, unknown>> => ({
    name,
    id: moduleIdOf(name),
    slug: slugOf(name),
    builtVersion: (await drafts.built(userId, name))?.contents.manifest.version ?? null,
    installed: (await installed(slugOf(name))) ?? null,
  });

  const guide = defineCoreTool({
    name: "module_guide",
    label: { ru: "Читаю правила модулей", en: "Read the module guide" },
    description:
      "Read this first when the owner asks to write or change a module: the rules, the files of the template module and the drafts there are. With `file` it returns that template file.",
    kind: "read",
    input: z.object({ file: z.string().max(200).optional() }),
    run: async ({ file }, { userId }) => {
      if (file !== undefined) {
        return { file, content: (await drafts.templateFile(file)) ?? null };
      }
      const names = await drafts.names(userId);
      return {
        guide: await Bun.file(new URL("../GUIDE.md", import.meta.url)).text(),
        templateFiles: await drafts.templateFiles(),
        drafts: await Promise.all(names.map((name) => stateOf(userId, name))),
      };
    },
  });

  const read = defineCoreTool({
    name: "module_read",
    label: { ru: "Читаю черновик модуля", en: "Read a module draft" },
    description:
      "The draft of a module: its files and the state of the installed version, with the error it failed with. With `path` it returns that file.",
    kind: "read",
    input: z.object({ name: Name, path: z.string().max(200).optional() }),
    run: async ({ name, path }, { userId }) => {
      if (path !== undefined) {
        return { path, content: (await drafts.read(userId, name, path)) ?? null };
      }
      return { ...(await stateOf(userId, name)), files: await drafts.files(userId, name) };
    },
  });

  const write = defineCoreTool({
    name: "module_write",
    label: { ru: "Правлю черновик модуля", en: "Edit a module draft" },
    description:
      "Create or change files of a module draft: whole files, content null removes one. Nothing runs and the installed module stays as it is until module_build and the owner's install.",
    kind: "write",
    reversible: true,
    input: z.object({
      name: Name,
      files: z
        .array(
          z.object({
            path: z.string().max(200),
            content: z.string().max(MAX_FILE_CHARS).nullable(),
          }),
        )
        .min(1)
        .max(MAX_FILES),
    }),
    run: ({ name, files }, { userId }) =>
      fixable(async () => ({
        revision: await drafts.write(userId, name, files),
        written: files.map((file) => file.path),
      })),
    undo: async ({ name }, { userId }, output) => {
      const parsed = Written.safeParse(output);
      if (!parsed.success) return { undone: false };
      return { undone: await drafts.restore(userId, name, parsed.data.revision) };
    },
  });

  const build = defineCoreTool({
    name: "module_build",
    label: { ru: "Собрать модуль", en: "Build a module" },
    description:
      "Build the draft into a package. On success the owner sees it in Settings, Modules, with its rights, and installs it there, or you ask them with module_install. On an error fix the files and build again.",
    kind: "write",
    reversible: true,
    input: z.object({ name: Name }),
    run: ({ name }, { userId }) =>
      fixable(async () => {
        const { contents, warnings } = await drafts.build(userId, name);
        const previous = await drafts.installed(userId, name);
        return {
          built: true,
          version: contents.manifest.version,
          ...(warnings.length > 0 && { warnings }),
          ...reviewPermissions(contents.manifest, previous?.contents.manifest),
          next: "The owner installs it in Settings, Modules (/settings/modules)",
        };
      }),
    undo: async ({ name }, { userId }) => {
      await drafts.dropBuild(userId, name);
      return { undone: true };
    },
  });

  const ask = defineCoreTool({
    name: "module_install",
    label: { ru: "Прошу установить модуль", en: "Ask to install a module" },
    description:
      "Ask the owner to install the last build of a draft. They get its rights in Telegram and in Settings, Modules, and install or decline there within a day. Nothing is installed by this call: say that the request waits for them, never that the module is installed.",
    kind: "write",
    reversible: true,
    input: z.object({ name: Name }),
    run: ({ name }, { userId }) =>
      fixable(async () => {
        const built = await drafts.built(userId, name);
        if (!built) throw new DraftError("There is no build yet, run module_build first");
        const request = await installRequests.ask({ userId, name, archive: built.archive });
        return {
          requested: true,
          requestId: request.id,
          version: built.contents.manifest.version,
          expiresAt: request.expiresAt.toISOString(),
          next: "The owner confirms in Telegram or in Settings, Modules (/settings/modules)",
        };
      }),
    undo: async (_input, { userId }, output) => {
      const parsed = Asked.safeParse(output);
      if (!parsed.success) return { undone: false };
      return { undone: await installRequests.withdraw(userId, parsed.data.requestId) };
    },
  });

  return grouped("studio", [guide, read, write, build, ask]);
}
