import { AppError, CommonErrors, type Database } from "@mosaic/core";
import { toLocale } from "@mosaic/i18n";
import type { PointedRef } from "@mosaic/sdk";
import { z } from "zod";
import { type CoreTool, coreToolHost, defineCoreTool, grouped } from "../core-tools.ts";
import type { ToolCallContext, ToolHost, ToolSpec } from "../ports.ts";
import type { AgentPreview } from "../preview.ts";
import { ARTIFACT_TYPE, type CoreRecordsPrisma } from "./core-records.ts";
import { createRecordLinks, type LinkedRecord, type RecordLinks } from "./record-links.ts";
import type { LinkableSource, LinkKind } from "./source.ts";

const refOf = (type: z.ZodType<string>) =>
  z.object({
    type,
    id: z.string().min(1).max(200).describe("The id the tools of its module and `search` return"),
  });

const pairOf = (type: z.ZodType<string>) => z.object({ from: refOf(type), to: refOf(type) });

const AnyType = z.string().min(1).max(120).describe("Kind of the record");

const Added = z.object({ linkId: z.string(), created: z.boolean() });

const WORDS = {
  ru: { record: "Запись", link: "Связать с", unlink: "Отвязать от" },
  en: { record: "Record", link: "Link with", unlink: "Unlink from" },
} as const;

const described = (item: LinkedRecord) => {
  const base = { ...item.ref, state: item.state };
  switch (item.state) {
    case "ok":
      return {
        ...base,
        title: item.record.title,
        ...(item.record.subtitle !== undefined && { subtitle: item.record.subtitle }),
        ...(item.record.muted && { muted: true }),
        ...(item.path !== null && { path: item.path }),
      };
    case "gone":
    case "unavailable":
      return base;
    default:
      return item satisfies never;
  }
};

/** Links between records of any modules (ADR-0070); the core knows a record only as `{ type, id }` */
function createLinkTools(links: RecordLinks): CoreTool[] {
  /** how a card names a record; one that is gone is named by its id */
  const nameOf = async (ref: PointedRef, context: ToolCallContext): Promise<string> => {
    try {
      const { record } = await links.record(ref, context);
      const kind = links.kinds().find((candidate) => candidate.type === ref.type);
      return kind ? `${record.title} · ${kind.title[toLocale(context.locale)]}` : record.title;
    } catch (error: unknown) {
      if (error instanceof AppError) return ref.id;
      throw error;
    }
  };

  const card = async (
    { from, to }: { from: PointedRef; to: PointedRef },
    action: "link" | "unlink",
    context: ToolCallContext,
  ): Promise<AgentPreview> => {
    const words = WORDS[toLocale(context.locale)];
    return {
      kind: "properties",
      rows: [
        { label: words.record, value: await nameOf(from, context) },
        { label: words[action], value: await nameOf(to, context) },
      ],
    };
  };

  const list = defineCoreTool({
    name: "links_list",
    label: { ru: "Смотрю связанное", en: "Look at linked records" },
    description:
      "What the owner has linked to a record, such as the notes and reminders linked to a task. Returns each record with type, id, title, screen path and state: ok, gone (deleted) or unavailable (its module is off). Links go both ways. `attached` lists files the record holds itself, such as those of a note.",
    kind: "read",
    input: refOf(AnyType),
    about: (input, context) => nameOf(input, context),
    run: async (input, context) => {
      const linked = (await links.related(input, context)).map(described);
      const { record } = await links.record(input, context);
      const held = await Promise.all(
        (record.files ?? []).map(async (id) => {
          const ref = { type: ARTIFACT_TYPE, id };
          // a trashed file is left out
          return links.record(ref, context).then(
            (found) => [{ ...ref, title: found.record.title }],
            (error: unknown) => {
              if (error instanceof AppError) return [];
              throw error;
            },
          );
        }),
      );
      const attached = held.flat();
      return { linked, ...(attached.length > 0 && { attached }) };
    },
  });

  const add = defineCoreTool({
    name: "links_add",
    label: { ru: "Связываю записи", en: "Link records" },
    description:
      "Link two existing records of the owner, of the same or of different modules, so that each shows the other. Find both ids first; linking twice changes nothing.",
    kind: "write",
    reversible: true,
    input: pairOf(AnyType),
    about: async ({ from, to }, context) =>
      `${await nameOf(from, context)} + ${await nameOf(to, context)}`,
    preview: (input, context) => card(input, "link", context),
    run: async ({ from, to }, context) => {
      const added = await links.add(from, to, context);
      return {
        linkId: added.linkId,
        created: added.created,
        from: added.from.record.title,
        to: added.to.record.title,
      };
    },
    undo: async (_input, _context, output) => {
      const { linkId, created } = Added.parse(output);
      // a link that was there before the call stays, and one removed since needs nothing
      if (created && (await links.ends(linkId))) await links.remove(linkId);
      return { unlinked: created };
    },
  });

  const remove = defineCoreTool({
    name: "links_remove",
    label: { ru: "Убираю связь", en: "Unlink records" },
    description: "Remove the link between two records; the records themselves stay.",
    kind: "write",
    reversible: true,
    input: pairOf(AnyType),
    about: async ({ from, to }, context) =>
      `${await nameOf(from, context)} - ${await nameOf(to, context)}`,
    preview: (input, context) => card(input, "unlink", context),
    run: async ({ from, to }) => {
      const linkId = await links.between(from, to);
      if (!linkId) {
        throw new AppError(CommonErrors.NOT_FOUND, { detail: "These records are not linked" });
      }
      await links.remove(linkId);
      return { unlinked: true };
    },
    undo: async ({ from, to }, context) => {
      await links.restore(context.userId, from, to);
      return { linked: true };
    },
  });

  return [list, add, remove];
}

/** the schema the model sees names the kinds the installed modules offer right now */
function offered(spec: ToolSpec, kinds: readonly LinkKind[]): ToolSpec {
  const type = z
    .enum(kinds.map((kind) => kind.type))
    .describe(
      kinds.map((kind) => `${kind.type}: ${kind.title.en} (${kind.moduleName.en})`).join("; "),
    );
  const input = spec.kind === "read" ? refOf(type) : pairOf(type);
  return { ...spec, inputSchema: z.toJSONSchema(input) };
}

/** `reading` lists only what looks, for the runs that must not propose changes to links */
export function linkToolHost(
  prisma: Pick<Database, "recordLink"> & CoreRecordsPrisma,
  source: LinkableSource,
  part: "reading" | "writing" | "all",
): ToolHost {
  const links = createRecordLinks(prisma, source);
  const tools = createLinkTools(links).filter(
    (tool) => part === "all" || (tool.kind === "read") === (part === "reading"),
  );
  const base = coreToolHost(grouped("links", tools));
  return {
    ...base,
    // without a kind to link there is nothing to offer; a card already made is still decided
    list: () => {
      const kinds = links.kinds();
      return kinds.length === 0 ? [] : base.list().map((spec) => offered(spec, kinds));
    },
    find: (name) => {
      const spec = base.find(name);
      const kinds = links.kinds();
      return spec && kinds.length > 0 ? offered(spec, kinds) : spec;
    },
  };
}
