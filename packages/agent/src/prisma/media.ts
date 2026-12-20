import type { UsageMeter } from "@mosaic/ai";
import type { ArtifactService } from "@mosaic/artifacts";
import { type Database, RequestContext } from "@mosaic/core";
import {
  type AttachmentService,
  classify,
  DEFAULT_IMAGE_DAILY_LIMIT,
  describeImage,
  generateImage,
  type LoadedAttachment,
} from "@mosaic/media";
import { budgetWindows } from "../budget.ts";
import type { AttachmentSource, ImageGenerationStore, PictureRoom } from "../media-tools.ts";
import type { ArtifactRef } from "../ports.ts";
import type { Reservations } from "../redis/reservations.ts";
import { askRole, type ModelDeps } from "./models.ts";
import { roleSource } from "./shared-ai.ts";

// a picture may outlive the wait of the answer, so it gets longer than that
export const IMAGE_TIMEOUT_MS = 5 * 60_000;
const DESCRIBE_TIMEOUT_MS = 60_000;

export interface MediaRunContext extends ModelDeps {
  /** a meter of another role whose cost is added to the total under the answer */
  meterOf(role: "vision" | "image"): UsageMeter;
  /** shared with the modules, which draw from the same day */
  reservations: Reservations;
  runId: string;
  conversationId: string;
  timeZone: string;
}

/** Describes images with the `vision` role; every call lands in `ai_usage` under that role and this run */
export function visionDescriber(
  context: MediaRunContext,
): (attachment: LoadedAttachment) => Promise<string> {
  return async (attachment) => {
    const signal = AbortSignal.timeout(DESCRIBE_TIMEOUT_MS);
    const { value } = await askRole(context, "vision", signal, (role) =>
      describeImage(role, context.meterOf("vision"), attachment, signal),
    );
    return value;
  };
}

export function attachmentSource(
  attachments: AttachmentService,
  describe: AttachmentSource["describeImage"],
): AttachmentSource {
  return { find: (id) => attachments.find(id), describeImage: describe };
}

/** The pictures the owner in context got today, the assistant's and the modules' together, and may get */
async function imageQuota(
  prisma: Database,
  timeZone: string,
): Promise<{ used: number; limit: number }> {
  const source = await roleSource(prisma, RequestContext.userId(), "image");
  const assignment = source?.kind === "own" ? source.assignment : source?.offer.assignment;
  const since = budgetWindows("month", timeZone, new Date()).dayStart;
  const used = await prisma.aiUsage.count({
    where: { userId: RequestContext.userId(), role: "image", createdAt: { gte: since } },
  });
  return { used, limit: assignment?.dailyLimit ?? DEFAULT_IMAGE_DAILY_LIMIT };
}

/** One picture of the day of the owner in context, counting those still being drawn by any process */
export async function reservePicture(
  prisma: Database,
  reservations: Reservations,
  timeZone: string,
): Promise<PictureRoom> {
  // held first and counted second: a picture that has just arrived shows in one of the two, never in neither
  const hold = await reservations.hold(`images:${RequestContext.userId()}`, 1);
  const { used, limit } = await imageQuota(prisma, timeZone);
  const left = limit - used - hold.held;
  if (left >= 0) return { ok: true, left, release: hold.release };
  await hold.release();
  return { ok: false, limit };
}

/** Pictures of the `image` role: counted per day of the owner, saved as image artifacts linked to the run */
export class PrismaImages implements ImageGenerationStore {
  constructor(
    private readonly context: MediaRunContext,
    private readonly artifacts: ArtifactService,
  ) {}

  reserve(): Promise<PictureRoom> {
    const { prisma, reservations, timeZone } = this.context;
    return reservePicture(prisma, reservations, timeZone);
  }

  async generate(input: {
    prompt: string;
    size: "1024x1024" | "1536x1024" | "1024x1536";
    title: string;
  }): Promise<ArtifactRef> {
    const { runId, conversationId } = this.context;
    const signal = AbortSignal.timeout(IMAGE_TIMEOUT_MS);
    const { value: image } = await askRole(this.context, "image", signal, (role) =>
      role.slot(signal, () =>
        generateImage(
          role,
          this.context.meterOf("image"),
          { prompt: input.prompt, size: input.size },
          signal,
        ),
      ),
    );
    const found = classify(image.bytes, "image/png", "image.png");
    const created = await this.artifacts.create({
      kind: "image",
      title: input.title,
      content: image.bytes,
      mime: found.class === "image" ? found.mime : "image/png",
      source: "agent",
      sourceRef: `run:${runId}`,
      conversationId,
      createdBy: `agent:run:${runId}`,
      note: input.prompt.slice(0, 200),
    });
    return { id: created.id, title: created.title, kind: created.kind, version: created.version };
  }

  async trash(artifactId: string): Promise<void> {
    await this.artifacts.trash([artifactId]);
  }
}
