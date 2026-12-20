import { createHash } from "node:crypto";
import { type Database, redact } from "@mosaic/core";
import { type ModuleDraft, Prisma } from "@mosaic/db";
import { z } from "zod";

/** a draft still `saving` after this long belongs to a process that died, the owner may decide on it again */
export const STALE_SAVING_MS = 2 * 60 * 1000;

export const waitingDraft = (now: Date): Prisma.ModuleDraftWhereInput => ({
  expiresAt: { gt: now },
  OR: [
    { status: "pending" },
    { status: "saving", updatedAt: { lt: new Date(now.getTime() - STALE_SAVING_MS) } },
  ],
});

/** changes with the content, so a yes counts only for what was shown */
export const draftRevision = (payload: unknown): string =>
  createHash("sha256").update(JSON.stringify(payload)).digest("base64url").slice(0, 8);

export const draftResult = (value: unknown): Prisma.InputJsonValue | typeof Prisma.JsonNull => {
  const parsed = z.json().safeParse(JSON.parse(JSON.stringify(value ?? null)));
  return parsed.success && parsed.data !== null ? parsed.data : Prisma.JsonNull;
};

export const draftErrorText = (error: unknown): string =>
  redact(error instanceof Error ? error.message : String(error)).slice(0, 2000);

export interface CarriedOut {
  result: unknown;
  /** set for a write that can be taken back until then */
  undoUntil: Date | null;
}

/** Null when the draft waits no more; a failed write leaves it waiting with the reason and throws */
export async function saveDraftOnce(
  prisma: Database,
  id: string,
  carryOut: () => Promise<CarriedOut>,
): Promise<ModuleDraft | null> {
  // claimed in one statement, so a double tap, a second tab or the agent does nothing twice
  const claimed = await prisma.moduleDraft.updateMany({
    where: { id, ...waitingDraft(new Date()) },
    data: { status: "saving", error: null },
  });
  if (claimed.count === 0) return null;
  try {
    const { result, undoUntil } = await carryOut();
    return await prisma.moduleDraft.update({
      where: { id },
      data: {
        status: "saved",
        result: draftResult(result),
        decidedAt: new Date(),
        reversible: undoUntil !== null,
        undoUntil,
      },
    });
  } catch (error: unknown) {
    await prisma.moduleDraft.update({
      where: { id },
      data: { status: "pending", error: draftErrorText(error) },
    });
    throw error;
  }
}
