import {
  journalAutomation,
  lineChanges,
  MEMORY_TIDY_CALL_PREFIX,
  MEMORY_TIDY_KEY,
  MEMORY_TIDY_PROMPT,
  MEMORY_TIDY_USAGE_SOURCE,
  memoryPin,
  readTidy,
  skipAutomation,
  type TidyChange,
  tidyFiles,
  tidyRequest,
} from "@mosaic/agent";
import { PrismaRoleStore, PrismaUsageSink, loadExchangeRates } from "@mosaic/agent/ai-stores";
import { readAiDisabled } from "@mosaic/agent/ai-state";
import type { BriefLineDeps } from "@mosaic/agent/brief-line";
import { optionalGateway } from "@mosaic/agent/models";
import { PrismaToolCalls } from "@mosaic/agent/tool-calls";
import { UsageMeter } from "@mosaic/ai";
import { MemoryFolder } from "@mosaic/artifacts";
import { type Database, isUniqueViolation, recordAudit } from "@mosaic/core";
import { toLocale } from "@mosaic/i18n";
import { ensureDailyJob, type JobContext, utcToLocal } from "@mosaic/scheduler";
import { hasRole } from "@mosaic/agent/shared-ai";

// The nightly «Порядок в памяти»: the `fast` role proposes, the owner decides on cards (docs/spec.md 6.4)

const TIMEOUT_MS = 90_000;
const DAY_MS = 24 * 60 * 60 * 1000;
/** a card ignored this long gives way to a new look, as a draft does */
const CARD_WINDOW_MS = 14 * DAY_MS;
const DECLINED_WINDOW_MS = 90 * DAY_MS;
const MAX_DECLINED = 20;

export const MEMORY_TIDY_JOB = {
  key: MEMORY_TIDY_KEY,
  time: "03:30",
  title: "Memory tidy",
  // off until the owner turns it on (docs/spec.md 9.2)
  paused: true,
} as const;

export const ensureMemoryTidyJob = (prisma: Database): Promise<number> =>
  ensureDailyJob(prisma, MEMORY_TIDY_JOB);

const TEXTS = {
  ru: {
    title: "Порядок в памяти",
    rewrite: "Обновить память",
    delete: "Удалить файл памяти",
    file: "Файл",
    why: "Почему",
    lines: "Строки",
    removed: "убрано",
    added: "добавлено",
    message: (count: number): string =>
      `Посмотрел память, предложений: ${count}. Ничего не изменено, пока вы не подтвердите карточки.`,
  },
  en: {
    title: "Memory tidy",
    rewrite: "Update memory",
    delete: "Delete a memory file",
    file: "File",
    why: "Why",
    lines: "Lines",
    removed: "removed",
    added: "added",
    message: (count: number): string =>
      `I went through the memory, proposals: ${count}. Nothing changes until you confirm the cards.`,
  },
} as const;

/** Never asks anything of a hub without AI: the run is only noted as skipped */
export async function runMemoryTidy(
  deps: BriefLineDeps,
  context: JobContext,
  signal: AbortSignal = new AbortController().signal,
): Promise<void> {
  const { prisma } = deps;
  const { userId, timeZone } = context;
  const texts = TEXTS[toLocale(context.language)];
  const identity = {
    userId,
    source: "core",
    key: MEMORY_TIDY_KEY,
    title: texts.title,
    trigger: "schedule" as const,
  };
  const fast = await hasRole(prisma, userId, "fast");
  if (!fast || (await readAiDisabled(prisma, userId))) {
    await skipAutomation(prisma, identity, "ai_unavailable");
    return;
  }
  const outcome = await journalAutomation(prisma, { ...identity, usesAi: true, timeZone }, () =>
    askForTidy(deps, context, signal),
  );
  if (outcome.status === "skipped") return;
  await recordAudit(prisma, {
    userId,
    action: "automation.run",
    category: "automation",
    source: "automation",
    actor: "system",
    resourceType: "automation",
    resourceName: MEMORY_TIDY_KEY,
    result: outcome.status === "completed" ? "success" : "failed",
    error: outcome.status === "failed" ? outcome.error : undefined,
  });
}

/** one look of the `fast` role over the memory; what it proposes waits on cards */
async function askForTidy(
  deps: BriefLineDeps,
  context: JobContext,
  signal: AbortSignal,
): Promise<void> {
  const { prisma } = deps;
  const { timeZone, now } = context;
  // the owner has not answered the last cards yet, so there is nothing new to ask a model about
  if (await stillWaiting(prisma, now)) return;
  const memory = new MemoryFolder(prisma);
  const stored = [];
  for (const entry of await memory.list()) {
    const file = await memory.read(entry.path);
    if (file) stored.push({ path: file.path, content: file.content });
  }
  const files = tidyFiles(stored);
  if (files.length === 0) return;
  const roles = new PrismaRoleStore(prisma, deps.secrets);
  const model = await optionalGateway({ prisma, roles, runtime: deps.runtime }, "fast");
  if (!model) return;
  const sink = new PrismaUsageSink(prisma, "fast", MEMORY_TIDY_USAGE_SOURCE);
  const meter = new UsageMeter(sink, await loadExchangeRates(prisma));
  const answer = await model.gateway.complete(
    {
      messages: [
        { role: "system", content: MEMORY_TIDY_PROMPT },
        {
          role: "user",
          content: tidyRequest({
            today: utcToLocal(now, timeZone).slice(0, 10),
            language: toLocale(context.language),
            files,
            declined: await declinedBefore(prisma, now),
          }),
        },
      ],
      meter,
    },
    AbortSignal.any([signal, AbortSignal.timeout(TIMEOUT_MS)]),
  );
  await meter.add(model.gateway.role, answer.usage);
  const changes = readTidy(answer.content, files);
  if (changes === null) throw new Error("The model answered with something other than a list");
  if (changes.length > 0) await propose(prisma, context, changes);
}

/** True while a card of an earlier night can still be confirmed; the others are closed here */
async function stillWaiting(prisma: Database, now: Date): Promise<boolean> {
  const memory = new MemoryFolder(prisma);
  const calls = new PrismaToolCalls(prisma);
  const rows = await prisma.toolCall.findMany({
    where: { status: "pending", callId: { startsWith: MEMORY_TIDY_CALL_PREFIX } },
  });
  let waiting = false;
  for (const record of calls.viewRows(rows)) {
    const pin = record.preview?.kind === "properties" ? record.preview.pin : undefined;
    const row = rows.find((candidate) => candidate.id === record.id);
    const path = pathOf(record.input);
    const file = path === null ? null : await memory.read(path);
    const fresh =
      file !== null &&
      pin === memoryPin(file.content) &&
      row !== undefined &&
      now.getTime() - row.createdAt.getTime() < CARD_WINDOW_MS;
    if (fresh) waiting = true;
    else await calls.update(record.id, { status: "expired", decidedAt: now });
  }
  return waiting;
}

const pathOf = (input: unknown): string | null =>
  typeof input === "object" && input !== null && "path" in input && typeof input.path === "string"
    ? input.path
    : null;

async function declinedBefore(
  prisma: Database,
  now: Date,
): Promise<Array<{ path: string; reason: string }>> {
  const rows = await prisma.toolCall.findMany({
    where: {
      status: "declined",
      callId: { startsWith: MEMORY_TIDY_CALL_PREFIX },
      createdAt: { gt: new Date(now.getTime() - DECLINED_WINDOW_MS) },
    },
    orderBy: { createdAt: "desc" },
    take: MAX_DECLINED,
  });
  return new PrismaToolCalls(prisma).viewRows(rows).flatMap((record) => {
    const path = pathOf(record.input);
    // the second row of the card is the reason
    const reason =
      record.preview?.kind === "properties" ? record.preview.rows[1]?.value : undefined;
    return path === null || reason === undefined ? [] : [{ path, reason }];
  });
}

/** Cards of a run in a hidden conversation, shown under a message in the main one, as a job's drafts are */
async function propose(
  prisma: Database,
  { userId, language, now }: JobContext,
  changes: readonly TidyChange[],
): Promise<void> {
  const texts = TEXTS[toLocale(language)];
  const run = await prisma.$transaction(async (tx) => {
    const conversation = await tx.conversation.create({
      data: { userId, kind: "job", title: texts.title },
    });
    const trigger = await tx.message.create({
      data: {
        userId,
        conversationId: conversation.id,
        role: "user",
        channel: "job",
        text: texts.title,
      },
    });
    return tx.agentRun.create({
      data: {
        userId,
        conversationId: conversation.id,
        triggerMessageId: trigger.id,
        status: "completed",
        startedAt: now,
        finishedAt: now,
      },
    });
  });
  const calls = new PrismaToolCalls(prisma);
  for (const [index, change] of changes.entries()) {
    const after = change.action === "rewrite" ? change.content : "";
    const lines = lineChanges(change.previous, after);
    const remove = change.action === "delete";
    await calls.create({
      runId: run.id,
      callId: `${MEMORY_TIDY_CALL_PREFIX}${index + 1}`,
      name: remove ? "memory_delete" : "memory_write",
      title: `${remove ? texts.delete : texts.rewrite}: ${change.path}`,
      kind: remove ? "destructive" : "write",
      input: remove ? { path: change.path } : { path: change.path, content: change.content },
      status: "pending",
      preview: {
        kind: "properties",
        rows: [
          { label: texts.file, value: change.path },
          { label: texts.why, value: change.reason },
          {
            label: texts.lines,
            value: `${texts.removed} ${lines.removed}, ${texts.added} ${lines.added}`,
          },
        ],
        pin: memoryPin(change.previous),
      },
      reversible: !remove,
      step: 1,
    });
  }
  const text = `**${texts.title}**\n\n${texts.message(changes.length)}`;
  const main = await mainConversation(prisma, userId);
  await prisma.message.create({
    data: {
      userId,
      conversationId: main.id,
      partId: main.partId,
      role: "assistant",
      channel: "job",
      text,
      runId: run.id,
    },
  });
  await prisma.conversation.update({ where: { id: main.id }, data: { updatedAt: now } });
  // the type makes the api send it to Telegram with the cards (ADR-0031)
  await prisma.notification.create({
    data: {
      userId,
      source: "core",
      title: texts.title,
      body: texts.message(changes.length),
      ref: { type: "run-cards", runId: run.id },
    },
  });
}

async function mainConversation(
  prisma: Database,
  userId: string,
): Promise<{ id: string; partId: string | null }> {
  const select = { id: true, partId: true } as const;
  const find = () => prisma.conversation.findFirst({ where: { kind: "main" }, select });
  const existing = await find();
  if (existing) return existing;
  try {
    return await prisma.conversation.create({ data: { userId, kind: "main" }, select });
  } catch (error: unknown) {
    if (!isUniqueViolation(error)) throw error;
    const winner = await find();
    if (!winner) throw error;
    return winner;
  }
}
