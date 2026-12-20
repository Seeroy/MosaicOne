import { moduleToolHost, titleOfCall } from "@mosaic/agent";
import { type Database, InjectPrisma } from "@mosaic/core";
import {
  type EntityInfo,
  ModuleManager,
  STALE_SAVING_MS,
  type ToolCallContext,
} from "@mosaic/module-runtime";
import {
  attachmentPropertiesOf,
  fieldsOfSchema,
  fieldText,
  type FormField,
  UiNodeSchema,
} from "@mosaic/renderer";
import { dictionaryOf } from "@mosaic/sdk";
import { toLocale } from "@mosaic/i18n";
import { Injectable } from "@nestjs/common";
import { z } from "zod";
import { type DraftRow, type Payload, PayloadSchema } from "./draft-row.ts";
import type { ModuleDraftView } from "./drafts.schemas.ts";

// a slow module must not hold the list of cards
const CARD_TIMEOUT_MS = 3_000;

const StoredPreview = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("summary"), text: z.string() }),
  z.object({
    kind: z.literal("properties"),
    rows: z.array(z.object({ label: z.string(), value: z.string() })),
  }),
]);

interface Card {
  title: string;
  rows: Array<{ label: string; value: string }>;
  card: Record<string, unknown> | null;
  fields: FormField[];
  duplicate: boolean;
  note: string | null;
}

const plainRows = (payload: Payload): Array<{ label: string; value: string }> =>
  Object.entries(payload).map(([label, value]) => ({ label, value: fieldText(value) }));

const within = <T>(work: Promise<T>): Promise<T> =>
  Promise.race([
    work,
    Bun.sleep(CARD_TIMEOUT_MS).then((): never => {
      throw new Error("the module did not answer in time");
    }),
  ]);

/** how a draft reads on a card, as the modules are now */
@Injectable()
export class DraftViews {
  constructor(
    @InjectPrisma() private readonly prisma: Database,
    private readonly modules: ModuleManager,
  ) {}

  /** the names of the files a payload points at; only what this module kept is named */
  private async fileNames(
    slug: string,
    schema: unknown,
    payload: Payload,
  ): Promise<ReadonlyMap<string, string>> {
    const wanted = attachmentPropertiesOf(schema).flatMap((property) => {
      const id = z.uuid().safeParse(payload[property]);
      return id.success ? [{ property, id: id.data }] : [];
    });
    if (wanted.length === 0) return new Map();
    const kept = await this.prisma.moduleAttachment.findMany({
      where: { moduleSlug: slug, artifactId: { in: wanted.map((item) => item.id) } },
      select: { artifactId: true, artifact: { select: { title: true } } },
    });
    const titles = new Map(kept.map((row) => [row.artifactId, row.artifact.title]));
    return new Map(wanted.map(({ property, id }) => [property, titles.get(id) ?? "?"]));
  }

  private async dictionary(
    slug: string,
    locale: string,
  ): Promise<Readonly<Record<string, string>>> {
    const path = await this.modules.packageFile(slug, `locales/${toLocale(locale)}.json`);
    return path === null ? {} : dictionaryOf(await Bun.file(path).json());
  }

  async view(
    row: DraftRow,
    context: ToolCallContext,
    now: Date = new Date(),
  ): Promise<ModuleDraftView> {
    const module = this.modules.contribution(row.moduleSlug);
    const language = toLocale(context.locale);
    const payload = PayloadSchema.catch({}).parse(row.payload);
    const entity =
      row.kind === "entity" ? module?.entities.find((item) => item.name === row.name) : undefined;
    const waits = row.status === "pending" || row.status === "saving";
    const shown =
      row.kind === "tool"
        ? await this.toolCard(row, payload, context)
        : await this.entityCard(row, entity, payload, context, waits);
    return {
      id: row.id,
      module: {
        slug: row.moduleSlug,
        name: module?.name ?? { ru: row.moduleSlug, en: row.moduleSlug },
        tileColor: module?.tile.color ?? "core",
      },
      kind: row.kind,
      name: row.name,
      title: entity?.title[language] ?? shown.title,
      status: row.status,
      origin: row.origin === "screen" ? "screen" : "module",
      payload,
      destructive: row.kind === "tool" && this.modules.toolInfo(row.name)?.kind === "destructive",
      rows: shown.rows,
      card: shown.card,
      fields: row.kind === "entity" && waits ? shown.fields : [],
      duplicate: shown.duplicate,
      note: shown.note,
      available: module !== undefined,
      interrupted:
        row.status === "saving" && row.updatedAt.getTime() < now.getTime() - STALE_SAVING_MS,
      error: row.error,
      createdAt: row.createdAt,
      expiresAt: row.expiresAt,
      undoUntil: row.undoUntil,
    };
  }

  private async toolCard(row: DraftRow, payload: Payload, context: ToolCallContext): Promise<Card> {
    const preview = StoredPreview.safeParse(row.preview);
    const rows = !preview.success
      ? plainRows(payload)
      : preview.data.kind === "properties"
        ? preview.data.rows
        : [];
    return {
      title:
        preview.success && preview.data.kind === "summary"
          ? preview.data.text
          : await this.titleOf(row.name, payload, context),
      rows,
      card: null,
      fields: [],
      duplicate: false,
      note: null,
    };
  }

  /** the words of a call of a tool; the name only stays for a tool whose module is gone */
  private async titleOf(name: string, payload: Payload, context: ToolCallContext): Promise<string> {
    const spec = this.modules.toolInfo(name);
    return spec ? titleOfCall(moduleToolHost(this.modules), spec, payload, context) : name;
  }

  private async entityCard(
    row: DraftRow,
    entity: EntityInfo | undefined,
    payload: Payload,
    context: ToolCallContext,
    waits: boolean,
  ): Promise<Card> {
    if (!entity) {
      return {
        title: row.name,
        rows: plainRows(payload),
        card: null,
        fields: [],
        duplicate: false,
        note: null,
      };
    }
    const dictionary = await this.dictionary(row.moduleSlug, context.locale);
    const label = (name: string, title?: string): string =>
      dictionary[`entities.${entity.name}.${name}`] ?? title ?? name;
    const fields = fieldsOfSchema(entity.schema, payload, label);
    const files = await this.fileNames(row.moduleSlug, entity.schema, payload);
    const rows = Object.entries(payload).flatMap(([name, value]) => {
      const text = files.get(name) ?? fieldText(value);
      const field = fields.find((candidate) => candidate.name === name);
      return text === "" ? [] : [{ label: field?.label ?? label(name), value: text }];
    });
    // a card that cannot be drawn and a look that fails leave the plain card: the draft is still decidable
    const [card, found] = await Promise.all([
      waits && entity.card !== null
        ? within(this.modules.renderView(entity.card, payload, context))
            .then((view) => ({ ...UiNodeSchema.parse(view.node) }))
            .catch(() => null)
        : null,
      waits && entity.evaluates
        ? within(this.modules.evaluateEntity(row.moduleSlug, entity.name, payload, context)).catch(
            () => null,
          )
        : null,
    ]);
    return {
      title: entity.name,
      rows,
      card,
      fields,
      duplicate: found !== null && found.duplicateOf !== null,
      note: found?.note ?? null,
    };
  }
}
