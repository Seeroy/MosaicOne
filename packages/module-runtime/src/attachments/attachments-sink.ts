import { talkAttachments, type TalkAttachment } from "@mosaic/agent/chat-attachments";
import type { ArtifactService, ArtifactView } from "@mosaic/artifacts";
import { type Database, SecretBox } from "@mosaic/core";
import type { ChatAttachment } from "@mosaic/sdk";
import { z } from "zod";
import { asOwner } from "../as-owner.ts";
import { PermissionDenied } from "../permission-denied.ts";

/** a tool runs for thirty seconds, a long operation it started may go on for a while */
const SCOPE_MS = 15 * 60 * 1000;
const MAX_LISTED = 20;
const MAX_ATTACHMENT_READ_BYTES = 20 * 1024 * 1024;

const ScopeSchema = z.object({
  purpose: z.literal("module-attachments"),
  slug: z.string(),
  userId: z.uuid(),
  triggerMessageId: z.uuid().optional(),
  runId: z.uuid().optional(),
  expiresAt: z.number(),
});
type AttachmentScope = z.output<typeof ScopeSchema>;

interface ScopedCall {
  userId: string;
  triggerMessageId?: string | undefined;
  runId?: string | undefined;
}

/** What the core does behind `ctx.attachments` and the attachments of a tool run */
export interface AttachmentsSink {
  /** a sealed pass naming the talk of one call, so a module cannot name a talk itself */
  scope(slug: string, call: ScopedCall): string | undefined;
  open(slug: string, pass: string): AttachmentScope;
  list(scope: AttachmentScope): Promise<Array<ChatAttachment & { current: boolean }>>;
  /** null when the file is not one of that talk */
  keep(scope: AttachmentScope, id: string): Promise<ChatAttachment | null>;
  get(slug: string, userId: string, id: string): Promise<ChatAttachment | null>;
  read(
    slug: string,
    userId: string,
    id: string,
  ): Promise<(ChatAttachment & { bytes: Uint8Array }) | null>;
  release(slug: string, userId: string, id: string): Promise<boolean>;
}

const described = (id: string, name: string, mime: string, size: number): ChatAttachment => ({
  id,
  name,
  mime,
  size,
  path: `/api/artifacts/${id}/download`,
});

const ofPart = (part: TalkAttachment): ChatAttachment =>
  described(part.artifactId, part.name, part.mime, part.size);

const ofView = (view: ArtifactView): ChatAttachment =>
  described(view.id, view.title, view.mime, view.size);

export function createAttachmentsSink(
  prisma: Database,
  artifacts: ArtifactService,
  secret: string,
  now: () => number = Date.now,
): AttachmentsSink {
  const box = new SecretBox(secret);
  const kept = async (moduleSlug: string, artifactId: string): Promise<ArtifactView | null> => {
    const row = await prisma.moduleAttachment.findFirst({
      where: { moduleSlug, artifactId, artifact: { deletedAt: null } },
    });
    return row ? artifacts.get(artifactId) : null;
  };

  return {
    scope(slug, call) {
      const { userId, triggerMessageId, runId } = call;
      if (triggerMessageId === undefined && runId === undefined) return undefined;
      const scope: AttachmentScope = {
        purpose: "module-attachments",
        slug,
        userId,
        triggerMessageId,
        runId,
        expiresAt: now() + SCOPE_MS,
      };
      return box.seal(JSON.stringify(scope));
    },
    open(slug, pass) {
      const scope = ScopeSchema.parse(JSON.parse(box.open(pass).plain));
      if (scope.slug !== slug || scope.expiresAt < now()) {
        throw new PermissionDenied(`${slug}: the attachments of that call are no longer open`);
      }
      return scope;
    },
    list: (scope) =>
      asOwner(scope.userId, async () => {
        const found = await talkAttachments(prisma, scope);
        return found
          .slice(0, MAX_LISTED)
          .map((part) => ({ ...ofPart(part), current: part.current }));
      }),
    keep: (scope, id) =>
      asOwner(scope.userId, async () => {
        const part = (await talkAttachments(prisma, scope)).find((item) => item.artifactId === id);
        if (!part) return null;
        const { userId, slug: moduleSlug } = scope;
        await prisma.moduleAttachment.upsert({
          where: { userId_moduleSlug_artifactId: { userId, moduleSlug, artifactId: id } },
          create: { userId, moduleSlug, artifactId: id },
          update: {},
        });
        return ofPart(part);
      }),
    get: (slug, userId, id) =>
      asOwner(userId, async () => {
        const view = await kept(slug, id);
        return view ? ofView(view) : null;
      }),
    read: (slug, userId, id) =>
      asOwner(userId, async () => {
        const view = await kept(slug, id);
        if (!view) return null;
        if (view.size > MAX_ATTACHMENT_READ_BYTES) {
          throw new Error(
            `The file ${id} is over ${MAX_ATTACHMENT_READ_BYTES} bytes, too big to read`,
          );
        }
        const { bytes } = await artifacts.readBytes(id);
        return { ...ofView(view), bytes };
      }),
    release: (moduleSlug, userId, artifactId) =>
      asOwner(userId, async () => {
        const gone = await prisma.moduleAttachment.deleteMany({
          where: { moduleSlug, artifactId },
        });
        return gone.count > 0;
      }),
  };
}
