import type { Database } from "@mosaic/core";
import { asOwner } from "./as-owner.ts";
import { Prisma } from "@mosaic/db";
import { type JsonObject, ManifestSchema, type ModuleDraftInfo } from "@mosaic/sdk";

/** a runaway import must not bury the owner's own cards */
export const MAX_OPEN_DRAFTS = 10;
export const DRAFT_LIFETIME_MS = 14 * 24 * 60 * 60 * 1000;
/** a note older than this is not sent any more */
const NOTE_WAITS_MS = 24 * 60 * 60 * 1000;
const MAX_PAYLOAD_BYTES = 64 * 1024;

/** What the core does for `ctx.drafts`; the module is named by the gateway, never by the module itself */
export interface DraftsSink {
  create(
    slug: string,
    request: { userId: string; entity: string; payload: JsonObject },
  ): Promise<ModuleDraftInfo>;
  get(slug: string, userId: string, id: string): Promise<ModuleDraftInfo | null>;
  discard(slug: string, userId: string, id: string): Promise<boolean>;
}

type DraftRow = Awaited<ReturnType<Database["moduleDraft"]["findUniqueOrThrow"]>>;

const infoOf = (row: DraftRow): ModuleDraftInfo => {
  const result = row.result;
  const resultId =
    typeof result === "object" && result !== null && !Array.isArray(result)
      ? result["id"]
      : undefined;
  return {
    id: row.id,
    entity: row.name,
    status: row.status === "undone" ? "declined" : row.status,
    resultId: typeof resultId === "string" ? resultId : null,
    createdAt: row.createdAt.toISOString(),
    expiresAt: row.expiresAt.toISOString(),
  };
};

const TEXTS = {
  ru: { title: "Черновик ждёт подтверждения", body: (name: string) => `Модуль «${name}»` },
  en: { title: "A draft is waiting for you", body: (name: string) => `Module "${name}"` },
} as const;

/** one note for what is proposed before it goes out: an import of ten rows does not ring ten times */
async function tellOwner(prisma: Database, slug: string, row: DraftRow): Promise<void> {
  const source = `mod:${slug}`;
  // a claimed one may have been drawn already, without this draft
  const onItsWay = await prisma.notification.count({
    where: {
      source,
      ref: { path: ["type"], equals: "draft" },
      deliveredAt: null,
      readAt: null,
      attempts: 0,
      createdAt: { gt: new Date(row.createdAt.getTime() - NOTE_WAITS_MS) },
    },
  });
  if (onItsWay > 0) return;
  const [user, installed] = await Promise.all([
    prisma.user.findUniqueOrThrow({ where: { id: row.userId }, select: { language: true } }),
    prisma.modulePackage.findUnique({ where: { slug }, select: { manifest: true } }),
  ]);
  const language = user.language === "en" ? "en" : "ru";
  const manifest = ManifestSchema.safeParse(installed?.manifest);
  const texts = TEXTS[language];
  await prisma.notification.create({
    data: {
      userId: row.userId,
      source,
      title: texts.title,
      body: texts.body(manifest.success ? manifest.data.name[language] : slug),
      ref: { type: "draft", id: row.id },
    },
  });
}

export function createDraftsSink(prisma: Database): DraftsSink {
  return {
    create: (slug, request) =>
      asOwner(request.userId, async () => {
        if (JSON.stringify(request.payload).length > MAX_PAYLOAD_BYTES) {
          throw new Error(`A draft of ${slug} is over ${MAX_PAYLOAD_BYTES} bytes`);
        }
        const now = new Date();
        const open = await prisma.moduleDraft.count({
          where: { moduleSlug: slug, status: "pending", expiresAt: { gt: now } },
        });
        if (open >= MAX_OPEN_DRAFTS) {
          throw new Error(
            `${slug} already has ${MAX_OPEN_DRAFTS} open drafts, the owner has to decide on them first`,
          );
        }
        const row = await prisma.moduleDraft.create({
          data: {
            userId: request.userId,
            moduleSlug: slug,
            kind: "entity",
            name: request.entity,
            payload: request.payload satisfies Prisma.InputJsonValue,
            origin: "module",
            expiresAt: new Date(now.getTime() + DRAFT_LIFETIME_MS),
          },
        });
        await tellOwner(prisma, slug, row);
        return infoOf(row);
      }),
    get: (slug, userId, id) =>
      asOwner(userId, async () => {
        const row = await prisma.moduleDraft.findFirst({
          where: { id, moduleSlug: slug, kind: "entity" },
        });
        return row ? infoOf(row) : null;
      }),
    discard: (slug, userId, id) =>
      asOwner(userId, async () => {
        const result = await prisma.moduleDraft.updateMany({
          where: { id, moduleSlug: slug, kind: "entity", status: "pending" },
          data: { status: "declined", decidedAt: new Date() },
        });
        return result.count > 0;
      }),
  };
}
