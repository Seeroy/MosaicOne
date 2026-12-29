import { withCalendarViews } from "@mosaic/calendar";
import { PrismaPlans } from "@mosaic/agent/plans";
import { Prisma } from "@mosaic/db";
import { PrismaToolCalls } from "@mosaic/agent/tool-calls";
import {
  answerQuestion,
  compositeToolHost,
  controlToolHost,
  coreToolHost,
  createArtifactTools,
  createHomeTools,
  createImageTools,
  createMemoryTools,
  createThemeTools,
  type Decision,
  decideToolCall,
  linkToolHost,
  projectToolHost,
  moduleToolHost,
  refreshView,
  runViewAction,
  type ToolCallRecord,
  type ToolHost,
  undoToolCall,
  type ViewChannel,
  viewCallOf,
} from "@mosaic/agent";
import { PrismaArtifacts } from "@mosaic/agent/artifacts";
import { ArtifactService, FontLibrary, MemoryFolder } from "@mosaic/artifacts";
import { createCalendarTools } from "@mosaic/calendar";
import { Extensions } from "@mosaic/extensions";
import {
  cardDecided,
  createBackgroundTools,
  createJobTools,
  workConversationsOf,
} from "@mosaic/jobs";
import { type Database, InjectPrisma } from "@mosaic/core";
import { createDraftTools, ModuleManager } from "@mosaic/module-runtime";
import { Injectable } from "@nestjs/common";
import { WidgetSources } from "../home/widget-sources.ts";
import { ConversationsService } from "./conversations.service.ts";
import { QueuedPictures } from "./queued-pictures.service.ts";
import { currentToolContext } from "../auth/tool-context.ts";

const drawnElsewhere = (): Promise<never> =>
  Promise.reject(new Error("pictures are generated in the worker"));

@Injectable()
export class ToolCallsService {
  constructor(
    @InjectPrisma() private readonly prisma: Database,
    private readonly modules: ModuleManager,
    private readonly conversations: ConversationsService,
    private readonly artifacts: ArtifactService,
    private readonly fonts: FontLibrary,
    private readonly extensions: Extensions,
    private readonly widgets: WidgetSources,
    private readonly pictures: QueuedPictures,
  ) {}

  /** the tool runs as the owner from the session, not from the card */
  async decide(toolCallId: string, approve: boolean, { fromTelegram = false } = {}) {
    // the cards of extensions are run here too, with the tools as they are installed now
    const extensions = (await this.extensions.forRun()).tools;
    // what the confirmed call makes belongs to the conversation that asked for it
    const asked = await this.prisma.toolCall.findUnique({
      where: { id: toolCallId },
      select: { run: { select: { conversationId: true } } },
    });
    const result = await this.finish(
      await decideToolCall(
        {
          ...(await this.deps([extensions], asked?.run.conversationId)),
          queued: this.pictures.calls(fromTelegram),
        },
        toolCallId,
        approve,
        await currentToolContext(this.prisma),
      ),
    );
    if (result.record.status === "ok") await this.refreshAfter(result.record);
    return result;
  }

  async answer(
    toolCallId: string,
    answer: { choices?: string[] | undefined; text?: string | undefined },
  ) {
    return this.finish(await answerQuestion(await this.deps(), toolCallId, answer));
  }

  async undo(toolCallId: string) {
    const record = await undoToolCall(
      await this.deps(),
      toolCallId,
      await currentToolContext(this.prisma),
    );
    await this.refreshAfter(record);
    return record;
  }

  /** the write policy is the same as for the agent */
  async viewAction(sourceId: string, action: unknown, channel: ViewChannel) {
    return runViewAction(
      { ...(await this.deps()), views: withCalendarViews(this.prisma, this.modules) },
      { sourceId, action, channel },
      await currentToolContext(this.prisma),
    );
  }

  /** what a Telegram widget calls to get fresh data */
  async view(sourceId: string) {
    return refreshView(
      { ...(await this.deps()), views: withCalendarViews(this.prisma, this.modules) },
      sourceId,
      await currentToolContext(this.prisma),
    );
  }

  /** A card or an "Undo" that came from a button of a view changes what that view shows */
  private async refreshAfter(record: ToolCallRecord): Promise<void> {
    const pressed = viewCallOf(record.callId);
    if (pressed) await this.view(pressed.sourceId);
  }

  async pending(conversationId: string) {
    // a job's result is a message here carrying the run id of the job, so its drafts wait in this chat too
    const delivered = await this.prisma.message.findMany({
      where: { conversationId, runId: { not: null } },
      select: { runId: true },
      distinct: ["runId"],
    });
    // a background task proposes its writes in a hidden conversation, the owner decides them where it reports
    const work = await workConversationsOf(this.prisma, conversationId);
    const rows = await this.prisma.toolCall.findMany({
      where: {
        status: "pending",
        OR: [
          { run: { conversationId: { in: [conversationId, ...work] } } },
          { runId: { in: delivered.flatMap((message) => (message.runId ? [message.runId] : [])) } },
        ],
      },
      orderBy: { createdAt: "desc" },
    });
    return new PrismaToolCalls(this.prisma).viewRows(rows);
  }

  async plan(conversationId: string) {
    return new PrismaPlans(this.prisma).current(conversationId);
  }

  /** the owner puts the checklist away; a run that goes on may write it anew */
  async dismissPlan(conversationId: string): Promise<void> {
    await this.prisma.conversation.update({
      where: { id: conversationId },
      data: { plan: Prisma.DbNull },
    });
  }

  /** the run carries on in the same conversation, as a message of the owner */
  private async finish(decision: Decision) {
    let continuation: { runId: string; queued: boolean } | null = null;
    // nothing is said in the hidden conversation of a task: its next run reads the decision
    const ofTask = !decision.queued && (await cardDecided(this.prisma, decision.record.runId));
    if (!ofTask && decision.continuation !== null) {
      const run = await this.prisma.agentRun.findUniqueOrThrow({
        where: { id: decision.record.runId },
        select: { conversationId: true },
      });
      // an answer already started is finished even past a limit (spec 11.5)
      continuation = await this.conversations.send(
        run.conversationId,
        decision.continuation,
        "decision",
        { overLimit: true, continuesRunId: decision.record.runId },
      );
    }
    return {
      record: decision.record,
      continuationRunId: continuation?.runId ?? null,
      continuationQueued: continuation?.queued ?? false,
    };
  }

  private async deps(more: readonly ToolHost[] = [], conversationId?: string) {
    const memory = new MemoryFolder(this.prisma);
    return {
      // the core's tools are needed to run and undo a memory write the owner confirmed or took back
      tools: compositeToolHost([
        controlToolHost,
        coreToolHost(createMemoryTools({ store: memory, runId: "owner" })),
        // "Undo" of an artifact create or update goes through its tool, like a memory write does
        coreToolHost(
          createArtifactTools({
            store: new PrismaArtifacts(this.artifacts, { runId: "owner", conversationId }),
          }),
        ),
        // "Undo" of a generated picture trashes its artifact; a confirmed one is queued for the worker
        coreToolHost(
          createImageTools({
            reserve: drawnElsewhere,
            generate: drawnElsewhere,
            trash: async (artifactId) => {
              await this.artifacts.trash([artifactId]);
            },
          }),
        ),
        // a job the owner confirmed in a card is created by its tool, here
        coreToolHost(createJobTools(this.prisma)),
        // so is a background task: this is the only way the agent's request to start one comes true
        coreToolHost(createBackgroundTools(this.prisma)),
        // drafts of modules the owner confirmed in a card are saved by its tool, here
        coreToolHost(createDraftTools(this.prisma, this.modules)),
        // an event the owner confirmed in a card is made or changed by its tool, here
        coreToolHost(createCalendarTools(this.prisma)),
        // "Undo" of a theme the agent changed goes through its tool too
        coreToolHost(createThemeTools(this.prisma, this.fonts)),
        // "Undo" of a widget the agent pinned goes through its tool too
        coreToolHost(
          createHomeTools(
            this.prisma,
            withCalendarViews(this.prisma, this.modules),
            this.modules,
            this.widgets.sources,
          ),
        ),
        // so is a link of two records, and "Undo" of it
        linkToolHost(this.prisma, this.modules, "all"),
        // and a project the agent made or filled, with "Undo"
        projectToolHost(this.prisma, this.modules, "all"),
        moduleToolHost(this.modules),
        ...more,
      ]),
      toolCalls: new PrismaToolCalls(this.prisma),
      plans: new PrismaPlans(this.prisma),
      // no audit sink: PrismaToolCalls writes the audit_log entry of every write, decision and undo
    };
  }
}
