import type { AgentMode } from "../modes.ts";
import type { MemoryFolder } from "@mosaic/artifacts";
import { DEFAULT_RETRY } from "@mosaic/ai";
import type { Confirmation } from "../confirmation.ts";
import type { EventSink } from "../ports.ts";
import { projectSourceFor, type ProjectSource } from "../project-context.ts";
import type { RunnerDeps } from "../runner.ts";
import { summarize, writeTitle } from "../summaries.ts";
import { withdrawReplacedCard } from "./card-reply.ts";
import {
  broughtInSince,
  carriesForeignWords,
  readAskBeforeWrite,
  readConfirmationLevel,
  readPlanApproval,
} from "./confirmation.ts";
import { PrismaConversations, PrismaLoadedTools, PrismaSummaries } from "./conversation-stores.ts";
import type { ExecutorDeps, UnattendedOptions } from "./executor.ts";
import { PrismaPlans } from "./plans.ts";
import { PrismaProjectSource } from "./projects.ts";
import type { FastModel, RunModels } from "./run-models.ts";
import type { ProjectRecord, RunRecord, TriggerRecord } from "./run-record.ts";
import type { PrismaRuns } from "./run-store.ts";
import type { RunTools } from "./run-tools.ts";
import { PrismaToolCalls } from "./tool-calls.ts";

export interface RunDepsInput {
  run: RunRecord;
  trigger: TriggerRecord;
  project: ProjectRecord | null;
  /** how the chat the run answers for works: a task answers for the chat it reports to */
  homeMode: AgentMode | undefined;
  unattended: UnattendedOptions | undefined;
  models: RunModels;
  fast: FastModel | null;
  tools: RunTools;
  memory: MemoryFolder;
  runs: PrismaRuns;
  sink: EventSink;
  secrets: readonly string[];
  signal: AbortSignal;
}

function projectOf(deps: ExecutorDeps, input: RunDepsInput): ProjectSource | undefined {
  const { project, homeMode } = input;
  if (!project) return undefined;
  const knowledge = homeMode === "hub" ? deps.knowledge : undefined;
  return projectSourceFor(new PrismaProjectSource(deps.prisma, project, knowledge), homeMode);
}

/** A run nobody watches and the conversation of a job always ask (ADR-0047) */
async function confirmationOf(
  deps: ExecutorDeps,
  { run, trigger, unattended, tools }: RunDepsInput,
): Promise<Confirmation | undefined> {
  if (unattended?.task) return unattended.task.confirmation;
  if (unattended || run.conversation.kind === "job") return undefined;
  const { prisma } = deps;
  // the parts of every collected message, of which the query below sees the first
  const inMessage = carriesForeignWords(trigger.parts);
  const broughtIn =
    inMessage ||
    (await broughtInSince(
      prisma,
      run.conversationId,
      run.triggerMessageId,
      tools.tools.list().flatMap((tool) => (tool.bringsContent ? [tool.name] : [])),
    ));
  return {
    level: () => readConfirmationLevel(prisma, run.conversationId),
    broughtIn,
    // a decided card carries on what came before it, the owner wrote nothing new
    broughtNow: trigger.channel === "decision" ? broughtIn : inMessage,
  };
}

function afterAnswer(deps: ExecutorDeps, input: RunDepsInput): RunnerDeps["afterAnswer"] {
  const { run, trigger, models, fast, signal } = input;
  const { conversation } = run;
  return async (answer) => {
    await models.gone.settle(models.gateway.role);
    if (!fast || conversation.kind !== "chat" || !conversation.titleAuto) return;
    const title = await writeTitle(fast, { question: trigger.text, answer }, signal);
    if (title === "") return;
    // only while the title is still ours: the owner may have renamed the chat meanwhile
    await deps.prisma.conversation.updateMany({
      where: { id: run.conversationId, titleAuto: true },
      data: { title, titleAuto: false },
    });
  };
}

/** Only a run the bot was telling, or a result asked for in the bot: elsewhere the chat is enough */
export async function tellTelegramLater(
  prisma: ExecutorDeps["prisma"],
  userId: string,
  runId: string,
  { text, artifactId }: { text: string; artifactId?: string },
  askedInBot = false,
): Promise<void> {
  const inTelegram =
    askedInBot ||
    (await prisma.agentRun.findFirst({
      where: { id: runId, userId, OR: [{ telegramWaits: true }, { telegramShown: true }] },
      select: { id: true },
    }));
  if (!inTelegram) return;
  await prisma.notification.create({
    data: {
      userId,
      source: "core",
      title: text,
      body: "",
      // asked for a moment ago, so quiet hours do not hold it back
      urgent: true,
      ...(artifactId !== undefined && { ref: { type: "artifact", artifactId } }),
    },
  });
}

export async function runnerDeps(deps: ExecutorDeps, input: RunDepsInput): Promise<RunnerDeps> {
  const { prisma } = deps;
  const { run, trigger, unattended, models, fast, runs, signal } = input;
  const runId = run.id;
  const task = unattended?.task;
  const conversations = new PrismaConversations(prisma);
  return {
    gateway: models.gateway,
    tools: input.tools.tools,
    plans: new PrismaPlans(prisma),
    // a task keeps its tools from step to step in its own hidden conversation
    loadedTools: new PrismaLoadedTools(prisma),
    memory: input.memory,
    project: projectOf(deps, input),
    toolCalls: new PrismaToolCalls(prisma),
    // the state of a background task is its plan and notes, not the talk of its earlier runs
    conversations: task
      ? {
          history: () => Promise.resolve([]),
          addAssistantMessage: (message) => conversations.addAssistantMessage(message),
        }
      : conversations,
    runs,
    sink: input.sink,
    audit: deps.audit,
    meter: models.meter,
    secrets: input.secrets,
    maxSteps: unattended?.maxSteps ?? deps.maxSteps,
    retry: deps.retry ?? DEFAULT_RETRY,
    idle: deps.idle && (() => deps.idle?.(runId) ?? (() => undefined)),
    draftOnly: unattended !== undefined && !task,
    confirmation: await confirmationOf(deps, input),
    askBeforeWrite: () => readAskBeforeWrite(prisma, run.userId),
    task,
    // nobody approves the plan of a task step, its start was confirmed
    planApproval: task
      ? "never"
      : unattended
        ? undefined
        : await readPlanApproval(prisma, run.userId),
    extensions: input.tools.extensionsPrompt,
    longWaitMs: deps.longWaitMs,
    lateResult: (result) => tellTelegramLater(prisma, run.userId, runId, result),
    log: deps.log,
    summaries:
      fast && !task
        ? {
            store: new PrismaSummaries(prisma),
            summarize: (request) => summarize(fast, request, signal),
          }
        : undefined,
    settle: async () => {
      const replaced = await withdrawReplacedCard(prisma, runId, trigger.parts);
      if (replaced !== null) await deps.cardWithdrawn?.(replaced);
    },
    afterAnswer: afterAnswer(deps, input),
  };
}
