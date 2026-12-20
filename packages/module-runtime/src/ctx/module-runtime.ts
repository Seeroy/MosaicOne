import type {
  BriefRequest,
  BriefSection,
  CalendarLayerChange,
  CalendarLayerCompletion,
  CalendarLayerItem,
  CalendarLayerRange,
  CommandResult,
  CounterRequest,
  DataExport,
  DataExportRequest,
  Expectation,
  ExpectationRequest,
  ExportCallContext,
  HttpRequest,
  HttpResponse,
  KnowledgeAnswer,
  KnowledgeQuery,
  LinkableRecord,
  LinkableResolveRequest,
  LinkableSearchRequest,
  ModuleCtx,
  ModuleEvent,
  SearchHit,
  ShareTitle,
  ToolPreview,
} from "@mosaic/sdk";
import type { ProviderHooks } from "../host/provider-hooks.ts";
import type {
  AutomationRun,
  CalendarLayerInfo,
  EntityCheck,
  EntityCommit,
  EntityEvaluation,
  ModuleDescription,
  RenderedView,
  ShareNamesRequest,
  ToolCallContext,
} from "../instance.ts";
import type { ModuleCounts } from "./outcome-shapes.ts";

export interface ModuleRuntime {
  readonly ctx: ModuleCtx;
  /** the hooks of the providers a host registered, run when the core asks */
  readonly providers: ProviderHooks;
  describe(): ModuleDescription;
  renderView(id: string, params: unknown, context: ToolCallContext): Promise<RenderedView>;
  runAutomation(key: string, run: AutomationRun): Promise<void>;
  runCommand(name: string, args: string, context: ToolCallContext): Promise<CommandResult>;
  runSearch(
    id: string,
    query: { userId: string; query: string; limit: number },
  ): Promise<SearchHit[]>;
  runKnowledge(id: string, query: KnowledgeQuery): Promise<KnowledgeAnswer>;
  runLinkResolve(entity: string, request: LinkableResolveRequest): Promise<LinkableRecord[]>;
  runLinkSearch(entity: string, request: LinkableSearchRequest): Promise<LinkableRecord[]>;
  evaluateEntity(
    name: string,
    payload: unknown,
    context: ToolCallContext,
  ): Promise<EntityEvaluation>;
  commitEntity(name: string, payload: unknown, context: ToolCallContext): Promise<EntityCommit>;
  /** whether a payload fits the entity's schema, with the places it does not */
  checkEntity(name: string, payload: unknown): Promise<EntityCheck>;
  deliverEvent(type: string, event: ModuleEvent): Promise<void>;
  callExport(fn: string, args: unknown, caller: ExportCallContext): Promise<unknown>;
  runTool(name: string, input: unknown, context: ToolCallContext): Promise<unknown>;
  previewTool(name: string, input: unknown, context: ToolCallContext): Promise<ToolPreview | null>;
  summarizeTool(name: string, input: unknown, context: ToolCallContext): Promise<string | null>;
  undoTool(name: string, input: unknown, context: ToolCallContext): Promise<unknown>;
  handleHttp(request: HttpRequest): Promise<HttpResponse | null>;
  /** the lines this module adds to the brief; empty when it registered no provider */
  runBrief(request: BriefRequest): Promise<BriefSection[]>;
  /** how many things of the module are hot, in all and by sub-section */
  runCounter(request: CounterRequest): Promise<ModuleCounts>;
  /** what the module expects of a day; empty when it registered no provider */
  runExpectations(request: ExpectationRequest): Promise<Expectation[]>;
  /** what the module's export provider gives; null when it registered none */
  collectExport(request: DataExportRequest): Promise<DataExport | null>;
  describeShares(kind: string, request: ShareNamesRequest): Promise<ShareTitle[]>;
  calendarLayers(): CalendarLayerInfo[];
  loadCalendarLayer(id: string, range: CalendarLayerRange): Promise<readonly CalendarLayerItem[]>;
  changeCalendarLayer(
    id: string,
    kind: "move" | "resize",
    change: CalendarLayerChange,
  ): Promise<void>;
  completeCalendarItem(id: string, completion: CalendarLayerCompletion): Promise<void>;
  close(): Promise<void>;
}
