import { AppError, CommonErrors, type Database } from "@mosaic/core";
import { toLocale } from "@mosaic/i18n";
import type { PointedRef } from "@mosaic/sdk";
import { z } from "zod";
import { type CoreTool, coreToolHost, defineCoreTool, grouped } from "../core-tools.ts";
import { ARTIFACT_TYPE, type CoreRecordsPrisma, PROJECT_TYPE } from "../links/core-records.ts";
import { createRecordLinks, type RecordLinks } from "../links/record-links.ts";
import type { LinkableSource } from "../links/source.ts";
import {
  MAX_PROJECT_INSTRUCTION_CHARS,
  PROJECT_TAG_CHARS,
  projectTag,
} from "../project-context.ts";
import type { ToolCallContext, ToolHost, ToolSpec } from "../ports.ts";
import type { AgentPreview } from "../preview.ts";
import { createProjectStore, type ProjectsPrisma, type ProjectStore } from "./store.ts";

const MAX_LISTED = 50;
const MAX_ITEMS = 20;

const ProjectId = z.uuid().describe("The id of the project from projects_list or `search`");

const itemsOf = (type: z.ZodType<string>) =>
  z.object({
    projectId: ProjectId,
    items: z
      .array(z.object({ type, id: z.string().min(1).max(200) }))
      .min(1)
      .max(MAX_ITEMS),
  });

const Items = itemsOf(z.string().min(1).max(120).describe("Kind of the record"));

const Changed = z.object({ files: z.array(z.string()), linkIds: z.array(z.string()) });
const Removed = z.object({
  files: z.array(z.string()),
  records: z.array(z.object({ type: z.string(), id: z.string() })),
});
const Created = z.object({ id: z.string() });

const WORDS = {
  ru: { project: "Проект", add: "Добавить", remove: "Убрать", instruction: "Инструкция" },
  en: { project: "Project", add: "Add", remove: "Remove", instruction: "Instruction" },
} as const;

const isFile = (ref: PointedRef): boolean => ref.type === ARTIFACT_TYPE;

function createProjectTools(
  prisma: Pick<Database, "project">,
  store: ProjectStore,
  links: RecordLinks,
): CoreTool[] {
  const titleOf = async (projectId: string, context: ToolCallContext): Promise<string> =>
    (await store.need(context.userId, projectId)).title;

  const card = async (
    { projectId, items }: z.output<typeof Items>,
    action: "add" | "remove",
    context: ToolCallContext,
  ): Promise<AgentPreview> => {
    const words = WORDS[toLocale(context.locale)];
    const names = await Promise.all(
      items.map(async (item) => (await links.record(item, context)).record.title),
    );
    return {
      kind: "properties",
      rows: [
        { label: words.project, value: await titleOf(projectId, context) },
        { label: words[action], value: names.join(", ") },
      ],
    };
  };

  async function takeBack(
    context: ToolCallContext,
    projectId: string,
    { files, linkIds }: z.output<typeof Changed>,
  ): Promise<void> {
    if (files.length > 0) await store.removeFiles(context.userId, projectId, files);
    for (const linkId of linkIds) {
      if (await links.ends(linkId)) await links.remove(linkId);
    }
  }

  const list = defineCoreTool({
    name: "projects_list",
    label: { ru: "Смотрю проекты", en: "Look at projects" },
    description:
      "The owner's projects: a project collects files and records of any modules. Returns id, title and tag; links_list with type core/project shows the records linked to one, artifact_search its files.",
    kind: "read",
    input: z.object({ query: z.string().max(80).default("") }),
    run: async ({ query }, context) => ({
      projects: (
        await prisma.project.findMany({
          where: {
            userId: context.userId,
            deletedAt: null,
            ...(query !== "" && { title: { contains: query, mode: "insensitive" as const } }),
          },
          orderBy: { updatedAt: "desc" },
          take: MAX_LISTED,
          select: {
            id: true,
            title: true,
            tag: true,
            files: {
              where: { artifact: { deletedAt: null } },
              select: { artifact: { select: { id: true, title: true } } },
              take: MAX_LISTED,
            },
          },
        })
      ).map(({ files, ...project }) => ({ ...project, files: files.map((row) => row.artifact) })),
    }),
  });

  const create = defineCoreTool({
    name: "projects_create",
    label: { ru: "Создаю проект", en: "Create a project" },
    description:
      "Create a project, a place that collects files, notes, tasks and other records; it needs no chat. Look with projects_list first, then fill it with projects_add.",
    kind: "write",
    reversible: true,
    input: z.object({
      title: z.string().trim().min(1).max(80),
      instruction: z
        .string()
        .trim()
        .max(MAX_PROJECT_INSTRUCTION_CHARS)
        .default("")
        .describe("What to keep to in chats of the project; only when the owner said so"),
    }),
    about: ({ title }) => title,
    preview: async ({ title, instruction }, context) => {
      const words = WORDS[toLocale(context.locale)];
      return {
        kind: "properties",
        rows: [
          { label: words.project, value: title },
          ...(instruction === "" ? [] : [{ label: words.instruction, value: instruction }]),
        ],
      };
    },
    run: async (input, context) => {
      const id = await store.create(context.userId, { ...input, mode: "hub" });
      return { id, title: input.title, path: `/projects/${id}` };
    },
    undo: async (_input, context, output) => ({
      removed: await store.remove(context.userId, Created.parse(output).id),
    }),
  });

  const add = defineCoreTool({
    name: "projects_add",
    label: { ru: "Добавляю в проект", en: "Add to a project" },
    description:
      "Put existing files (type core/artifact) and records of modules, such as notes and tasks, into a project. Find the ids first; adding twice changes nothing.",
    kind: "write",
    reversible: true,
    input: Items,
    about: ({ projectId }, context) => titleOf(projectId, context),
    preview: (input, context) => card(input, "add", context),
    run: async ({ projectId, items }, context) => {
      // every item is looked up before the first write, so a wrong id adds nothing
      for (const item of items) {
        if (item.type === PROJECT_TYPE) throw new AppError(CommonErrors.NOT_FOUND);
        await links.record(item, context);
      }
      const fileIds = items.filter(isFile).map((item) => item.id);
      const files =
        fileIds.length === 0 ? [] : await store.addFiles(context.userId, projectId, fileIds);
      const linkIds: string[] = [];
      try {
        for (const item of items.filter((candidate) => !isFile(candidate))) {
          const added = await links.add({ type: PROJECT_TYPE, id: projectId }, item, context);
          if (added.created) linkIds.push(added.linkId);
        }
      } catch (error: unknown) {
        // a failed call has no "Undo", so what it already added goes back here
        await takeBack(context, projectId, { files, linkIds });
        throw error;
      }
      return { files, linkIds };
    },
    undo: async ({ projectId }, context, output) => {
      const changed = Changed.parse(output);
      await takeBack(context, projectId, changed);
      return { removed: changed.files.length + changed.linkIds.length };
    },
  });

  const remove = defineCoreTool({
    name: "projects_remove",
    label: { ru: "Убираю из проекта", en: "Remove from a project" },
    description: "Take files and records out of a project; they themselves stay.",
    kind: "write",
    reversible: true,
    input: Items,
    about: ({ projectId }, context) => titleOf(projectId, context),
    preview: (input, context) => card(input, "remove", context),
    run: async ({ projectId, items }, context) => {
      await store.need(context.userId, projectId);
      const fileIds = items.filter(isFile).map((item) => item.id);
      const files =
        fileIds.length === 0 ? [] : await store.removeFiles(context.userId, projectId, fileIds);
      const records: PointedRef[] = [];
      for (const item of items.filter((candidate) => !isFile(candidate))) {
        const linkId = await links.between({ type: PROJECT_TYPE, id: projectId }, item);
        if (!linkId) continue;
        await links.remove(linkId);
        records.push(item);
      }
      return { files, records };
    },
    undo: async ({ projectId }, context, output) => {
      const { files, records } = Removed.parse(output);
      if (files.length > 0) await store.addFiles(context.userId, projectId, files);
      for (const record of records) {
        await links.restore(context.userId, { type: PROJECT_TYPE, id: projectId }, record);
      }
      return { restored: files.length + records.length };
    },
  });

  const Changes = z.object({
    title: z.string().trim().min(1).max(80).optional(),
    instruction: z.string().trim().max(MAX_PROJECT_INSTRUCTION_CHARS).optional(),
    tag: z.string().trim().max(PROJECT_TAG_CHARS).optional(),
    pinned: z.boolean().optional(),
  });
  const Previous = z.object({ previous: Changes });

  const write = (projectId: string, userId: string, changes: z.output<typeof Changes>) =>
    prisma.project.update({
      where: { id: projectId, userId },
      data: {
        ...(changes.title !== undefined && { title: changes.title }),
        ...(changes.instruction !== undefined && { instruction: changes.instruction }),
        ...(changes.tag !== undefined && { tag: changes.tag }),
        ...(changes.pinned !== undefined && { pinned: changes.pinned }),
      },
    });

  const update = defineCoreTool({
    name: "projects_update",
    label: { ru: "Настраиваю проект", en: "Change a project" },
    description:
      "Rename a project, change its instruction or tag, pin or unpin it. Mode and model are set by the owner on its page.",
    kind: "write",
    reversible: true,
    input: Changes.extend({ projectId: ProjectId }).refine(
      ({ projectId: _projectId, ...changes }) =>
        Object.values(changes).some((value) => value !== undefined),
      { message: "nothing to change" },
    ),
    about: ({ projectId }, context) => titleOf(projectId, context),
    preview: async ({ projectId, ...changes }, context) => {
      const words = WORDS[toLocale(context.locale)];
      return {
        kind: "properties",
        rows: [
          { label: words.project, value: await titleOf(projectId, context) },
          ...Object.entries(changes).map(([label, value]) => ({ label, value: String(value) })),
        ],
      };
    },
    run: async ({ projectId, ...changes }, context) => {
      const found = await store.need(context.userId, projectId);
      const tag = changes.tag === undefined ? undefined : projectTag(changes.tag);
      if (tag !== undefined) await store.needFreeTag(context.userId, tag, projectId);
      await write(projectId, context.userId, { ...changes, tag });
      return {
        previous: {
          ...(changes.title !== undefined && { title: found.title }),
          ...(changes.instruction !== undefined && { instruction: found.instruction }),
          ...(tag !== undefined && { tag: found.tag }),
          ...(changes.pinned !== undefined && { pinned: found.pinned }),
        },
      };
    },
    undo: async ({ projectId }, context, output) => {
      await write(projectId, context.userId, Previous.parse(output).previous);
      return { restored: true };
    },
  });

  const drop = defineCoreTool({
    name: "projects_delete",
    label: { ru: "Удаляю проект", en: "Delete a project" },
    description:
      "Delete a project. Its chats, files, records and memory file stay. Only when the owner asks.",
    kind: "destructive",
    input: z.object({ projectId: ProjectId }),
    about: ({ projectId }, context) => titleOf(projectId, context),
    preview: async ({ projectId }, context) => ({
      kind: "summary",
      text: await titleOf(projectId, context),
    }),
    run: async ({ projectId }, context) => {
      await store.need(context.userId, projectId);
      return { deleted: await store.remove(context.userId, projectId) };
    },
  });

  return [list, create, add, remove, update, drop];
}

/** the schema the model sees names the kinds that may go into a project right now */
function offered(spec: ToolSpec, links: RecordLinks): ToolSpec {
  if (spec.name !== "projects_add" && spec.name !== "projects_remove") return spec;
  const kinds = links.kinds().filter((kind) => kind.type !== PROJECT_TYPE);
  const type = z
    .enum(kinds.map((kind) => kind.type))
    .describe(kinds.map((kind) => `${kind.type}: ${kind.title.en}`).join("; "));
  return { ...spec, inputSchema: z.toJSONSchema(itemsOf(type)) };
}

export function projectToolHost(
  prisma: ProjectsPrisma & CoreRecordsPrisma & Pick<Database, "recordLink">,
  source: LinkableSource,
  part: "reading" | "writing" | "all",
): ToolHost {
  const links = createRecordLinks(prisma, source);
  const tools = createProjectTools(prisma, createProjectStore(prisma), links).filter(
    (tool) => part === "all" || (tool.kind === "read") === (part === "reading"),
  );
  const base = coreToolHost(grouped("projects", tools));
  return {
    ...base,
    list: () => base.list().map((spec) => offered(spec, links)),
    find: (name) => {
      const spec = base.find(name);
      return spec && offered(spec, links);
    },
  };
}
