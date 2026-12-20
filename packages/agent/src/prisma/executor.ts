import type { AiRuntime, RetryPolicy } from "@mosaic/ai";
import { type ArtifactService, MemoryFolder } from "@mosaic/artifacts";
import {
  type Database,
  loadModuleScope,
  RequestContext,
  runAsUser,
  type SecretBox,
} from "@mosaic/core";
import { AttachmentService } from "@mosaic/media";
import type { ProviderSearch, WebService } from "@mosaic/web-layer";
import type { Redis } from "ioredis";
import { withoutQuestions } from "../asks/observer.ts";
import { readBudget } from "../budget.ts";
import type { Confirmation } from "../confirmation.ts";
import type { HelpEntry } from "../core-help.ts";
import type { CoreTool } from "../core-tools.ts";
import { RunCostLimit } from "../forced-end.ts";
import type { TaskRun } from "../loop/params.ts";
import type { AuditSink, ToolHost } from "../ports.ts";
import { RedisEventSink } from "../redis/run-events.ts";
import { runAgent } from "../runner.ts";
import { toolHintsOf } from "../tool-hints.ts";
import type { ViewSource } from "../views.ts";
import type { CheckDraft } from "./draft-edit.ts";
import { visionDescriber } from "./media.ts";
import type { ModuleKnowledge } from "./projects.ts";
import { runnerDeps } from "./run-deps.ts";
import { failRun } from "./run-failure.ts";
import { userContentOf } from "./run-input.ts";
import { openRunModels } from "./run-models.ts";
import { claimTurn } from "./run-queue.ts";
import { loadQueuedRun, type RunRecord, type TriggerRecord } from "./run-record.ts";
import { PrismaRuns } from "./run-store.ts";
import { runTools } from "./run-tools.ts";
import { holdRun, RUN_HEARTBEAT_MS } from "./run-watch.ts";
import { SpendingCap } from "./spending-cap.ts";
import { hasRole } from "./shared-ai.ts";

export interface ExecutorDeps {
  prisma: Database;
  redis: Redis;
  secrets: SecretBox;
  runtime: AiRuntime;
  tools: ToolHost;
  /** the web layer of one run: the search of the owner's provider differs from run to run, as does who pays */
  web?: ((providerSearch: ProviderSearch | undefined) => WebService) | undefined;
  /** tools of the core that only an answer to the owner may use, such as creating a job (never an unattended run) */
  attendedTools?: ToolHost | undefined;
  /** tools of attended runs of the administrator alone */
  administratorTools?: ToolHost | undefined;
  /** writes of the core a background task may propose; it never gets the attended tools, so it cannot start a task */
  taskTools?: ToolHost | undefined;
  /** skills and MCP servers of the owner, read anew for every attended run; an unattended one never asks (ADR-0030) */
  extensions?: (() => Promise<{ tools: ToolHost; prompt: string }>) | undefined;
  /** sections of `get_help` that other packages of the core bring, such as the calendar */
  help?: readonly HelpEntry[] | undefined;
  /** views of installed modules, drawn in the thread with `show_view` */
  views?: ViewSource | undefined;
  /** the check of a module on a draft the owner replied to; without it such a draft is not changed by words */
  checkDraft?: CheckDraft | undefined;
  artifacts: ArtifactService;
  /** records of modules for the knowledge base of a project */
  knowledge?: ModuleKnowledge | undefined;
  audit?: AuditSink | undefined;
  maxSteps?: number | undefined;
  /** how a model request of a run is sent again after a passing failure; absent: `DEFAULT_RETRY` */
  retry?: RetryPolicy | undefined;
  /** a run waits for its provider and does nothing meanwhile; the returned function says it is back */
  idle?: ((runId: string) => () => void) | undefined;
  /** how often a run that is going is marked as held; absent: `RUN_HEARTBEAT_MS` */
  heartbeatMs?: number | undefined;
  /** a waiting card of the run named here was taken back because the owner had it made again */
  cardWithdrawn?: ((runId: string) => Promise<unknown>) | undefined;
  /** how long a tool that queued work is waited for */
  longWaitMs?: number | undefined;
  log?: ((message: string) => void) | undefined;
  /** a voice message fetched from Telegram again, for a model that hears it */
  voiceFile?: ((telegramFileId: string) => Promise<Uint8Array>) | undefined;
}

/** unattended runs get read only tools, writes become cards and cost is capped (ADR-0015) */
export interface UnattendedOptions {
  /** the `ai_usage.source` of its calls, e.g. `job:<id>` */
  usageSource: string;
  /** core tools only for this kind of run, such as the "already seen" list of a digest */
  extraTools?: readonly CoreTool[] | undefined;
  /** the model role of the run; `chat` when left out or while no model is assigned to the asked one */
  role?: "chat" | "fast" | undefined;
  /** the run is stopped once its calls cost this much in roubles; a call with no known price counts as an assumed one */
  maxCostRub?: number | null | undefined;
  maxSteps?: number | undefined;
  /** the run is a step of a background task: it may write, ask and keep a plan under the task's policy (ADR-0051) */
  task?: (TaskRun & { confirmation: Confirmation }) | undefined;
  /** the chat the work was started in: the instruction and the files of its project reach the run */
  home?: { conversationId: string; about: string } | undefined;
}

export interface ExecuteResult {
  /** the run was cut short for passing `maxCostRub` */
  overBudget: boolean;
}

interface Execution {
  run: RunRecord;
  trigger: TriggerRecord;
  unattended: UnattendedOptions | undefined;
  cap: SpendingCap;
  signal: AbortSignal;
}

/** Runs one queued agent run in the worker: loads what the run needs, then hands over to the loop */
export class AgentRunExecutor {
  constructor(private readonly deps: ExecutorDeps) {}

  async execute(
    runId: string,
    outerSignal: AbortSignal,
    unattended?: UnattendedOptions,
  ): Promise<ExecuteResult> {
    const capped = new AbortController();
    let overBudget = false;
    const signal = AbortSignal.any([outerSignal, capped.signal]);
    // a run that waits for an earlier one of its chat is delivered again when its turn comes
    if (!(await claimTurn(this.deps.prisma, runId))) return { overBudget };
    const loaded = await loadQueuedRun(this.deps.prisma, runId);
    if (!loaded) return { overBudget };

    const release = await holdRun(
      this.deps.prisma,
      runId,
      this.deps.heartbeatMs ?? RUN_HEARTBEAT_MS,
      this.deps.log,
    );
    const limitRub = unattended
      ? (unattended.maxCostRub ?? null)
      : await this.answerLimit(loaded.run);
    const cap = new SpendingCap(limitRub, () => {
      overBudget = true;
      // a job explains the stop itself, an answer of a chat ends with the code of the limit
      capped.abort(unattended || limitRub === null ? undefined : new RunCostLimit(limitRub));
    });
    const { userId } = loaded.run;
    const answering = runAsUser(userId, { type: "user", id: userId }, () =>
      this.answer({ ...loaded, unattended, cap, signal }),
    );
    await answering.finally(release);
    return { overBudget };
  }

  /** the owner's limit on what one answer in a chat may cost; null while it is not set */
  private async answerLimit(run: RunRecord): Promise<number | null> {
    if (run.conversation.kind === "job") return null;
    const { runRub } = await readBudget(this.deps.prisma, run.userId);
    return runRub;
  }

  private async answer({ run, trigger, unattended, cap, signal }: Execution): Promise<void> {
    const { prisma } = this.deps;
    RequestContext.bindRun(run.id);
    const sink = new RedisEventSink(this.deps.redis);
    const runs = new PrismaRuns(prisma);
    const secrets: string[] = [];
    try {
      // the tools, guides and views of modules hidden from the account are not there for this run
      await loadModuleScope(prisma);
      // the hidden conversation of a task is in no project: it takes the one of the chat it reports to
      const home = unattended?.home
        ? await prisma.conversation.findUnique({
            where: { id: unattended.home.conversationId },
            include: { project: true },
          })
        : run.conversation;
      // a deleted project no longer says anything to its chats
      const project = home?.project?.deletedAt === null ? home.project : null;
      const models = await openRunModels(this.deps, {
        run,
        project,
        unattended,
        runs,
        sink,
        cap,
        secrets,
      });
      const canSee = await hasRole(prisma, run.userId, "vision");
      const describe = canSee ? visionDescriber(models.media) : undefined;
      const attachments = new AttachmentService(this.deps.artifacts);
      const userContent = await userContentOf(
        this.deps,
        trigger,
        models.gateway.role,
        attachments,
        describe,
      );
      const fast = await models.fast();
      const memory = new MemoryFolder(prisma);
      const tools = await runTools(this.deps, {
        run,
        trigger,
        project,
        unattended,
        models: [...models.chain, ...(fast?.chain ?? [])],
        meter: models.meter,
        media: models.media,
        memory,
        attachments,
        describe,
      });
      const deps = await runnerDeps(this.deps, {
        run,
        trigger,
        project,
        homeMode: home?.mode,
        unattended,
        models,
        fast,
        tools,
        memory,
        runs,
        sink,
        secrets,
        signal,
      });
      const respond = (): Promise<void> =>
        runAgent(deps, {
          runId: run.id,
          conversationId: run.conversationId,
          triggerMessageId: run.triggerMessageId,
          partId: trigger.partId,
          userText: trigger.text,
          userContent,
          ...(unattended?.home && { projectQuery: unattended.home.about }),
          hints: toolHintsOf(trigger.parts),
          context: {
            userId: run.userId,
            locale: run.user.language,
            timeZone: run.user.timezone,
            triggerMessageId: run.triggerMessageId,
          },
          mode: run.conversation.mode,
          conversationKind: run.conversation.kind,
          webSearch: run.conversation.webSearch,
          signal,
        });
      // a task writes on its own: nobody just recorded anything that could be asked about
      await (unattended?.task ? withoutQuestions(respond) : respond());
    } catch (error: unknown) {
      await failRun({ id: run.id, runs, sink, secrets }, signal, error);
    }
  }
}
