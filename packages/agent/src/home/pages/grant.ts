import { AppError, CommonErrors, type Database } from "@mosaic/core";
import { AgentErrors } from "../../errors.ts";
import type { ToolHost } from "../../ports.ts";
import { readToolOf } from "../assembled/compute.ts";
import { lockHome, readStoredHome } from "../store.ts";
import { findPage } from "./artifact.ts";
import { digestOf, type HomePage } from "./definition.ts";

/** `none`: the page asks for nothing; `needed`: it asks and has no consent that still holds */
export type PageAccess = "none" | "needed" | "granted";

export interface StoredGrant {
  versionId: string;
  digest: string;
}

/** A consent holds only for the very version the owner saw and the very data it listed */
export function accessOf(
  page: Pick<HomePage, "sources">,
  currentVersionId: string,
  grant: StoredGrant | null,
): PageAccess {
  if (page.sources.length === 0) return "none";
  return grant?.versionId === currentVersionId && grant.digest === digestOf(page.sources)
    ? "granted"
    : "needed";
}

/** no agent tool calls this; nothing is granted if the page or list changed since `seen` (ADR-0055) */
export async function grantPage(
  prisma: Database,
  tools: ToolHost,
  userId: string,
  side: readonly string[],
  widgetId: string,
  seen: { versionId: string; digest: string },
): Promise<HomePage> {
  return prisma.$transaction(async (tx) => {
    await lockHome(tx, userId);
    const state = await readStoredHome(tx, side);
    const widget = state.pages.find((item) => item.id === widgetId);
    if (!widget) throw new AppError(CommonErrors.NOT_FOUND);
    const source = await findPage(tx, widget.artifactId);
    if (!source) throw new AppError(CommonErrors.NOT_FOUND);
    const digest = digestOf(widget.sources);
    if (
      widget.sources.length === 0 ||
      seen.digest !== digest ||
      seen.versionId !== source.versionId
    )
      throw new AppError(AgentErrors.PAGE_ACCESS_OUTDATED);
    const missing = widget.sources.find(({ tool }) => !readToolOf(tools, tool));
    if (missing) {
      throw new AppError(AgentErrors.HOME_WIDGET_SOURCE_UNAVAILABLE, {
        params: { tool: missing.tool },
      });
    }
    const { artifactId } = widget;
    await tx.pageGrant.upsert({
      where: { artifactId },
      create: { userId, artifactId, versionId: source.versionId, digest },
      update: { versionId: source.versionId, digest },
    });
    // what was kept under another list of data is nobody's to read any more
    await tx.pageState.deleteMany({ where: { artifactId, scope: { notIn: ["", digest] } } });
    // the page starts with what it had without data, and never writes back there while it sees data
    if ((await tx.pageState.count({ where: { artifactId, scope: digest } })) === 0) {
      const kept = await tx.pageState.findMany({ where: { artifactId, scope: "" } });
      await tx.pageState.createMany({
        data: kept.map(({ key, value, bytes }) => ({
          userId,
          artifactId,
          scope: digest,
          key,
          value,
          bytes,
        })),
      });
    }
    return widget;
  });
}

export async function revokePage(prisma: Database, artifactId: string): Promise<void> {
  await prisma.pageGrant.deleteMany({ where: { artifactId } });
}
