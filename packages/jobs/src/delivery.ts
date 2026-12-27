import type { ArtifactService } from "@mosaic/artifacts";
import { type Database, isUniqueViolation, runAsSystem, runAsUser } from "@mosaic/core";
import { toLocale } from "@mosaic/i18n";
import { type AttachmentPart, partOf } from "@mosaic/media";
import { withoutAppLinks } from "@mosaic/renderer";
import { NOTIFICATION_BODY_CHARS, postToChat } from "./chat-message.ts";
import { formatOf, notifyOwner, type RunWithJob } from "./job-run.ts";
import { RUN_TEXTS } from "./runner-texts.ts";
import { JobDeliverySchema } from "./schemas.ts";

export interface DeliveryDeps {
  prisma: Database;
  /** where a job that delivers a file puts it; without it the result goes as text */
  artifacts?: Pick<ArtifactService, "create"> | undefined;
  now: () => Date;
  log?: ((message: string) => void) | undefined;
}

export interface RunResult {
  agentRunId: string;
  reply: string;
  drafts: number;
  digest: string;
}

/** the run id on the message is what shows its drafts */
export async function deliverResult(
  deps: DeliveryDeps,
  row: RunWithJob,
  result: RunResult,
): Promise<void> {
  const { prisma } = deps;
  const { agentRunId, reply, drafts, digest } = result;
  const texts = RUN_TEXTS[toLocale(row.user.language)];
  // the chat draws the digest under the message, a notification has only text
  const body = [reply, digest, drafts > 0 ? texts.drafts(drafts) : ""].filter(
    (part) => part !== "",
  );
  const conversationId =
    JobDeliverySchema.catch("main").parse(row.job.delivery) === "chat"
      ? await ownConversation(prisma, row)
      : await mainConversation(prisma, row.userId);
  const file =
    formatOf(row.job) === "file" && reply !== ""
      ? await saveFile(deps, row, agentRunId, conversationId, reply)
      : null;
  const words = file ? "" : reply;
  await runAsSystem(() =>
    postToChat(prisma, {
      userId: row.userId,
      conversationId,
      channel: "job",
      text:
        reply === "" && digest === ""
          ? texts.draftsOnly(row.job.title)
          : [`**${row.job.title}**`, words].filter(Boolean).join("\n\n"),
      ...(file && { parts: [file] }),
      runId: agentRunId,
    }),
  );
  // the type makes the api deliver it, with the digest as a view and the proposed writes as cards (ADR-0031)
  await notifyOwner(
    prisma,
    row,
    row.job.title,
    // app links go before the cut, half of one would reach the owner as a raw address
    withoutAppLinks(body.join("\n\n")).slice(0, NOTIFICATION_BODY_CHARS),
    "job-result",
  );
}

/** null when the file could not be stored, the text goes instead */
async function saveFile(
  deps: DeliveryDeps,
  row: RunWithJob,
  agentRunId: string,
  conversationId: string,
  report: string,
): Promise<AttachmentPart | null> {
  const library = deps.artifacts;
  if (!library) return null;
  const day = deps.now().toISOString().slice(0, 10);
  try {
    const created = await runAsUser(row.userId, { type: "system" }, () =>
      library.create({
        kind: "document",
        title: `${row.job.title.slice(0, 180)} ${day}.md`,
        content: report,
        source: "job",
        sourceRef: row.jobId,
        conversationId,
        jobRunId: row.id,
        createdBy: `agent:run:${agentRunId}`,
      }),
    );
    return partOf(created);
  } catch (error: unknown) {
    deps.log?.(`job run ${row.id} could not save its file: ${String(error)}`);
    return null;
  }
}

/** The conversation of a job that delivers apart; made at the first delivery and again if it was deleted */
async function ownConversation(prisma: Database, row: RunWithJob): Promise<string> {
  const { chatId, id: jobId, title } = row.job;
  return runAsSystem(async () => {
    if (chatId !== null) {
      // a new result brings an archived chat back to the list
      const kept = await prisma.conversation.updateMany({
        where: { id: chatId, userId: row.userId },
        data: { archivedAt: null },
      });
      if (kept.count > 0) return chatId;
    }
    const created = await prisma.conversation.create({
      data: { userId: row.userId, kind: "chat", title },
      select: { id: true },
    });
    await prisma.job.update({ where: { id: jobId }, data: { chatId: created.id } });
    return created.id;
  });
}

/** The one main conversation of the owner, as the api makes it on first use */
async function mainConversation(prisma: Database, userId: string): Promise<string> {
  const find = (): Promise<{ id: string } | null> =>
    runAsSystem(() =>
      prisma.conversation.findFirst({ where: { userId, kind: "main" }, select: { id: true } }),
    );
  const existing = await find();
  if (existing) return existing.id;
  try {
    const created = await runAsSystem(() =>
      prisma.conversation.create({ data: { userId, kind: "main" }, select: { id: true } }),
    );
    return created.id;
  } catch (error: unknown) {
    if (!isUniqueViolation(error)) throw error;
    const winner = await find();
    if (!winner) throw error;
    return winner.id;
  }
}
