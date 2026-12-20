import { type Database, runAsSystem } from "@mosaic/core";

const findRun = (prisma: Database, runId: string) =>
  runAsSystem(() =>
    prisma.agentRun.findUnique({
      where: { id: runId },
      include: { conversation: { include: { project: true } }, user: true },
    }),
  );

export type RunRecord = NonNullable<Awaited<ReturnType<typeof findRun>>>;
export type ProjectRecord = NonNullable<RunRecord["conversation"]["project"]>;
export type TriggerRecord = NonNullable<Awaited<ReturnType<typeof findTrigger>>>;

const findTrigger = (prisma: Database, messageId: string) =>
  runAsSystem(() => prisma.message.findUnique({ where: { id: messageId } }));

/** the messages that waited for one turn read as one message, kept under the id of the first */
async function collected(prisma: Database, first: TriggerRecord): Promise<TriggerRecord> {
  if (first.runId === null) return first;
  const messages = await runAsSystem(() =>
    prisma.message.findMany({
      where: { conversationId: first.conversationId, role: "user", runId: first.runId },
      orderBy: { id: "asc" },
    }),
  );
  if (messages.length < 2) return first;
  return {
    ...first,
    text: messages
      .map((message) => message.text)
      .filter(Boolean)
      .join("\n\n"),
    parts: messages.flatMap((message) => (Array.isArray(message.parts) ? message.parts : [])),
  };
}

/** null when the run vanished or was already handled, as with a redelivered job */
export async function loadQueuedRun(
  prisma: Database,
  runId: string,
): Promise<{ run: RunRecord; trigger: TriggerRecord } | null> {
  const run = await findRun(prisma, runId);
  if (!run || run.status !== "queued") return null;
  const trigger = await findTrigger(prisma, run.triggerMessageId);
  return trigger ? { run, trigger: await collected(prisma, trigger) } : null;
}
