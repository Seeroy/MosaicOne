import { widgetRun } from "@mosaic/core";
import {
  type BriefRequest,
  type BriefSection,
  type CalendarLayerChange,
  type CalendarLayerCompletion,
  type CalendarLayerItem,
  type CalendarLayerRange,
  type CommandResult,
  type CounterRequest,
  type DataExport,
  type DataExportRequest,
  DataExportSchema,
  type ShareTitle,
  type Expectation,
  type ExpectationRequest,
  ExpectationsSchema,
  type ExportCallContext,
  type HttpRequest,
  type HttpResponse,
  type KnowledgeAnswer,
  type KnowledgeQuery,
  type LinkableRecord,
  type LinkableResolveRequest,
  type LinkableSearchRequest,
  ModuleError,
  type ModuleEvent,
  type SearchHit,
  type ToolPreview,
} from "@mosaic/sdk";
import { z } from "zod";
import {
  CommandOutcomeShape,
  type ModuleCounts,
  ModuleCountsShape,
} from "../ctx/outcome-shapes.ts";
import {
  type AutomationRun,
  type CalendarLayerInfo,
  CalendarLayerShape,
  CheckShape,
  CommitShape,
  DescriptionShape,
  type EntityCheck,
  type EntityCommit,
  type EntityEvaluation,
  EvaluationShape,
  type ModuleDescription,
  type ModuleInstance,
  type RenderedView,
  RenderedViewShape,
  type ToolCallContext,
  type ShareNamesRequest,
  ShareTitlesShape,
} from "../instance.ts";
import { PermissionDenied } from "../permission-denied.ts";
import { openingOf } from "../share-entries.ts";
import { issueTicket } from "./call-ticket.ts";
import {
  type FetchAnswer,
  type HookConnection,
  type HookName,
  type HookStep,
  HookStepSchema,
  type ProviderHost,
} from "../provider-wire.ts";
import { HostProcess, type HostSpawnOptions, type HostStats } from "./host-process.ts";
import { type HostReply, HostReplySchema, type HostRequest, userOfRequest } from "./protocol.ts";
import {
  BriefShape,
  HttpReplyShape,
  KnowledgeShape,
  LayerItemsShape,
  LinkableRecordsShape,
  PreviewShape,
  SearchHitsShape,
  SummaryShape,
} from "./reply-shapes.ts";

/** One module-host process per isolated module, as the core talks to it */
export class HostInstance implements ModuleInstance, ProviderHost {
  readonly where = "host";
  readonly slug: string;
  private readonly process: HostProcess;
  private readonly ticketSecret: string;

  constructor(options: HostSpawnOptions) {
    this.slug = options.slug;
    this.ticketSecret = options.ticketSecret;
    this.process = new HostProcess(options, () => this.ping());
  }

  start(): Promise<HostStats> {
    return this.process.start();
  }

  stats(): HostStats {
    return this.process.stats();
  }

  stop(): Promise<void> {
    return this.process.stop();
  }

  private async rpc(request: HostRequest): Promise<unknown> {
    const widget = widgetRun();
    const userId = userOfRequest(request);
    const share = userId === undefined ? undefined : openingOf(request.type);
    const ticket =
      userId === undefined
        ? undefined
        : issueTicket(this.ticketSecret, this.slug, userId, Date.now(), share);
    const response = await fetch("http://module-host/rpc", {
      method: "POST",
      body: JSON.stringify({
        ...request,
        ...(widget && { widget: true }),
        ...(ticket !== undefined && { ticket }),
        ...(share && { share }),
      }),
      // the host sees the dropped request and aborts the signal of the tool
      ...(widget && { signal: widget.signal }),
      headers: { "content-type": "application/json" },
      unix: this.process.socket,
    });
    const reply: HostReply = HostReplySchema.parse(await response.json());
    if (!reply.ok) {
      if (reply.moduleError) {
        const { code, params } = reply.moduleError;
        throw new ModuleError(code, params, reply.error);
      }
      throw reply.refusal
        ? new PermissionDenied(reply.error, reply.refusal)
        : new Error(reply.error);
    }
    return reply.result;
  }

  async ping(): Promise<void> {
    await this.rpc({ type: "ping" });
  }

  /** the host collects what `ctx.brief` registered; the core asks for it when the brief is due */
  async brief(request: BriefRequest): Promise<BriefSection[]> {
    return BriefShape.parse(await this.rpc({ type: "brief", request }));
  }

  async expectations(request: ExpectationRequest): Promise<Expectation[]> {
    return ExpectationsSchema.parse(await this.rpc({ type: "expectations", request }));
  }

  async counter(request: CounterRequest): Promise<ModuleCounts> {
    return ModuleCountsShape.parse(await this.rpc({ type: "counter", request }));
  }

  async collectExport(request: DataExportRequest): Promise<DataExport | null> {
    // the host parsed it already; it is parsed again because the host is another process
    return DataExportSchema.nullable().parse(await this.rpc({ type: "data.export", request }));
  }

  async describeShares(kind: string, request: ShareNamesRequest): Promise<ShareTitle[]> {
    return ShareTitlesShape.parse(await this.rpc({ type: "shares.describe", kind, request }));
  }

  async calendarLayers(): Promise<CalendarLayerInfo[]> {
    return z.array(CalendarLayerShape).parse(await this.rpc({ type: "calendar.layers" }));
  }

  async loadCalendarLayer(
    id: string,
    range: CalendarLayerRange,
  ): Promise<readonly CalendarLayerItem[]> {
    return LayerItemsShape.parse(await this.rpc({ type: "calendar.load", id, range }));
  }

  async changeCalendarLayer(
    id: string,
    kind: "move" | "resize",
    change: CalendarLayerChange,
  ): Promise<void> {
    await this.rpc({ type: "calendar.change", id, kind, change });
  }

  async completeCalendarItem(id: string, completion: CalendarLayerCompletion): Promise<void> {
    await this.rpc({ type: "calendar.complete", id, completion });
  }

  async renderView(id: string, params: unknown, context: ToolCallContext): Promise<RenderedView> {
    return RenderedViewShape.parse(await this.rpc({ type: "view", id, params, context }));
  }

  async runAutomation(key: string, run: AutomationRun): Promise<void> {
    await this.rpc({ type: "automation.run", key, run });
  }

  async runCommand(name: string, args: string, context: ToolCallContext): Promise<CommandResult> {
    return CommandOutcomeShape.parse(await this.rpc({ type: "command.run", name, args, context }));
  }

  async search(
    id: string,
    query: { userId: string; query: string; limit: number },
  ): Promise<SearchHit[]> {
    return SearchHitsShape.parse(await this.rpc({ type: "search", id, query }));
  }

  async knowledge(id: string, query: KnowledgeQuery): Promise<KnowledgeAnswer> {
    const asked = { ...query, words: [...query.words] };
    return KnowledgeShape.parse(await this.rpc({ type: "knowledge", id, query: asked }));
  }

  async resolveLinkables(
    entity: string,
    request: LinkableResolveRequest,
  ): Promise<readonly LinkableRecord[]> {
    const asked = { ...request, ids: [...request.ids] };
    return LinkableRecordsShape.parse(
      await this.rpc({ type: "links.resolve", entity, request: asked }),
    );
  }

  async searchLinkables(
    entity: string,
    request: LinkableSearchRequest,
  ): Promise<readonly LinkableRecord[]> {
    return LinkableRecordsShape.parse(await this.rpc({ type: "links.search", entity, request }));
  }

  async evaluateEntity(
    name: string,
    payload: unknown,
    context: ToolCallContext,
  ): Promise<EntityEvaluation> {
    return EvaluationShape.parse(
      await this.rpc({ type: "entity.evaluate", name, payload, context }),
    );
  }

  async commitEntity(
    name: string,
    payload: unknown,
    context: ToolCallContext,
  ): Promise<EntityCommit> {
    return CommitShape.parse(await this.rpc({ type: "entity.commit", name, payload, context }));
  }

  async checkEntity(name: string, payload: unknown): Promise<EntityCheck> {
    return CheckShape.parse(await this.rpc({ type: "entity.check", name, payload }));
  }

  async deliverEvent(type: string, event: ModuleEvent): Promise<void> {
    await this.rpc({ type: "event.deliver", eventType: type, event });
  }

  callExport(fn: string, args: unknown, caller: ExportCallContext): Promise<unknown> {
    return this.rpc({ type: "export.call", fn, args, caller });
  }

  async providerStart(kind: string, hook: HookName, connection: HookConnection): Promise<HookStep> {
    return HookStepSchema.parse(await this.rpc({ type: "provider.start", kind, hook, connection }));
  }

  async providerResume(session: string, id: string, answer: FetchAnswer): Promise<HookStep> {
    return HookStepSchema.parse(await this.rpc({ type: "provider.resume", session, id, answer }));
  }

  providerGuess(kind: string, model: string): Promise<unknown> {
    return this.rpc({ type: "provider.guess", kind, model });
  }

  providerBilled(kind: string, usage: object): Promise<unknown> {
    return this.rpc({ type: "provider.billed", kind, usage: { ...usage } });
  }

  async describe(): Promise<ModuleDescription> {
    const result = await this.rpc({ type: "describe" });
    return DescriptionShape.parse(result);
  }

  runTool(name: string, input: unknown, context: ToolCallContext): Promise<unknown> {
    return this.rpc({ type: "tool.run", name, input, context });
  }

  async previewTool(
    name: string,
    input: unknown,
    context: ToolCallContext,
  ): Promise<ToolPreview | null> {
    return PreviewShape.parse(await this.rpc({ type: "tool.preview", name, input, context }));
  }

  async summarizeTool(
    name: string,
    input: unknown,
    context: ToolCallContext,
  ): Promise<string | null> {
    const result = await this.rpc({ type: "tool.summary", name, input, context });
    return SummaryShape.parse(result);
  }

  undoTool(name: string, input: unknown, context: ToolCallContext): Promise<unknown> {
    return this.rpc({ type: "tool.undo", name, input, context });
  }

  async handleHttp(request: HttpRequest): Promise<HttpResponse | null> {
    return HttpReplyShape.parse(await this.rpc({ type: "http", request }));
  }
}
