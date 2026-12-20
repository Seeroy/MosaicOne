import {
  AskDeclarationsSchema,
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
  type ShareTitle,
  type Expectation,
  type ExpectationRequest,
  type ExportCallContext,
  type HttpRequest,
  type HttpResponse,
  type KnowledgeAnswer,
  type KnowledgeQuery,
  type LinkableRecord,
  type LinkableResolveRequest,
  type LinkableSearchRequest,
  type ModuleEvent,
  type SearchHit,
  type ToolPreview,
  type UiNode,
  WIDGET_KINDS,
} from "@mosaic/sdk";
import { z } from "zod";
import type { ModuleCounts } from "./ctx/outcome-shapes.ts";
import { ProviderSpecSchema } from "./provider-wire.ts";

const Localized = z.object({ ru: z.string(), en: z.string() });
const JsonSchemaShape = z.record(z.string(), z.unknown());

const ToolInfoShape = z.object({
  name: z.string(),
  description: z.string(),
  /** the action in the owner's words, what the interface shows instead of the name */
  label: Localized,
  kind: z.enum(["read", "write", "destructive"]),
  /** executes at once with an "Undo" window instead of waiting for confirmation */
  reversible: z.boolean(),
  /** a read that leaves nothing behind, so a question to the search may call it */
  lookup: z.boolean(),
  /** a write that can go into what another account shared: the core holds it for a card at every level */
  sharesWrite: z.boolean().default(false),
  /** JSON Schema of the input, what the model and MCP see */
  inputSchema: JsonSchemaShape,
});
export type ToolInfo = z.infer<typeof ToolInfoShape>;

const RouteInfoShape = z.object({
  method: z.string(),
  path: z.string(),
  /** the tool a successful call counts as, for the questions after a record */
  records: z.string().nullable(),
});
export type RouteInfo = z.infer<typeof RouteInfoShape>;

const EntityInfoShape = z.object({
  name: z.string(),
  title: Localized,
  card: z.string().nullable(),
  /** event types published after a commit */
  events: z.object({ created: z.string().nullable(), updated: z.string().nullable() }),
  /** JSON Schema of the draft payload, what the form and the model see */
  schema: JsonSchemaShape,
  evaluates: z.boolean(),
  /** the tool a saved draft counts as, for the questions after a record */
  recordedAs: z.string().nullable(),
});
export type EntityInfo = z.infer<typeof EntityInfoShape>;

const WidgetShape = z
  .object({ kind: z.enum(WIDGET_KINDS), maxItems: z.number().int().nullable() })
  .nullable();

const ViewInfoShape = z.object({
  id: z.string(),
  title: Localized.nullable(),
  widget: WidgetShape,
  paramsSchema: JsonSchemaShape,
});
export type ViewInfo = z.infer<typeof ViewInfoShape>;

const AutomationInfoShape = z.object({
  key: z.string(),
  title: Localized,
  /** the cron rule, or null when only the owner starts it */
  cron: z.string().nullable(),
  usesAi: z.boolean(),
  defaultMode: z.enum(["on", "off"]),
});
export type AutomationInfo = z.infer<typeof AutomationInfoShape>;

const SearchProviderShape = z.object({ id: z.string(), title: z.string() });
export type SearchProviderInfo = z.infer<typeof SearchProviderShape>;

const LinkableInfoShape = z.object({ entity: z.string(), title: Localized, icon: z.string() });
export type LinkableInfo = z.infer<typeof LinkableInfoShape>;

/** the same shape from a process of the core or a host */
export const DescriptionShape = z.object({
  tools: z.array(ToolInfoShape),
  routes: z.array(RouteInfoShape),
  entities: z.array(EntityInfoShape),
  views: z.array(ViewInfoShape),
  automations: z.array(AutomationInfoShape),
  searchProviders: z.array(SearchProviderShape),
  /** ids of the providers of tagged records, for the knowledge base of projects */
  knowledgeProviders: z.array(z.string()).default([]),
  /** kinds of records the owner may link to anything */
  linkables: z.array(LinkableInfoShape).default([]),
  /** the kinds the module can name for sharing, the same as `shares` of its manifest */
  shares: z.array(z.string()).default([]),
  /** bot commands, by their own short names */
  commands: z.array(z.object({ name: z.string(), description: Localized })).default([]),
  /** event types the module listens to, as the manifest names them */
  subscriptions: z.array(z.string()),
  /** names the module implements for `ctx.modules.call` of others */
  exports: z.array(z.string()),
  /** what the hub may ask the owner about on the module's behalf (ADR-0052) */
  asks: AskDeclarationsSchema,
  /** AI providers of a host, for the core to register; a module in the core registers its own and lists none */
  providers: z.array(ProviderSpecSchema),
});
export type ModuleDescription = z.infer<typeof DescriptionShape>;

/** A layer a module put on the calendar, without its functions: what the screen lists and the owner switches */
export const CalendarLayerShape = z.object({
  /** unique inside the module */
  id: z.string(),
  title: z.union([z.string(), Localized]),
  /** the layer can take a drag or a stretch, so its items are not read-only */
  movable: z.boolean(),
  resizable: z.boolean(),
  /** its done and not-done items can be ticked from the screens */
  completable: z.boolean(),
  hatched: z.boolean(),
});
export type CalendarLayerInfo = z.infer<typeof CalendarLayerShape>;

export const RenderedViewShape = z.object({
  title: Localized.nullable(),
  widget: WidgetShape,
  node: z.looseObject({ type: z.string() }),
});
export type RenderedView = Omit<z.infer<typeof RenderedViewShape>, "node"> & { node: UiNode };

export const EvaluationShape = z.object({
  duplicateOf: z.string().nullable(),
  note: z.string().nullable(),
});
export type EntityEvaluation = z.infer<typeof EvaluationShape>;

export const CommitShape = z.object({ id: z.string(), updated: z.boolean() });
export type EntityCommit = z.infer<typeof CommitShape>;

export const CheckShape = z.object({
  /** empty when the payload fits */
  errors: z.array(z.object({ path: z.string(), message: z.string() })),
});
export type EntityCheck = z.infer<typeof CheckShape>;

export interface ToolCallContext {
  userId: string;
  locale: string;
  timeZone: string;
  /** the message a run answers and the run of a decided card, which name the talk of a tool call */
  triggerMessageId?: string | undefined;
  runId?: string | undefined;
  /** set by the manager alone: opens the attachments of that talk to this call */
  attachmentPass?: string | undefined;
}

export const ShareTitlesShape = z
  .array(z.object({ id: z.string(), title: z.string().max(2000) }))
  .max(500);

export interface ShareNamesRequest {
  userId: string;
  ids: string[];
}

export interface AutomationRun extends ToolCallContext {
  trigger: "schedule" | "manual";
}

/** A running module as the core sees it, wherever it lives: in this process or in a module-host */
export interface ModuleInstance {
  readonly slug: string;
  readonly where: "in-process" | "host";
  describe(): Promise<ModuleDescription>;
  runTool(name: string, input: unknown, context: ToolCallContext): Promise<unknown>;
  previewTool(name: string, input: unknown, context: ToolCallContext): Promise<ToolPreview | null>;
  /** the line of the tool about this call; null when it words none */
  summarizeTool(name: string, input: unknown, context: ToolCallContext): Promise<string | null>;
  undoTool(name: string, input: unknown, context: ToolCallContext): Promise<unknown>;
  /** lines for the morning brief; an isolated host adds none until its RPC exists */
  brief(request: BriefRequest): Promise<BriefSection[]>;
  /** what the module expects of a day, filled or not */
  expectations(request: ExpectationRequest): Promise<Expectation[]>;
  /** how many things of the module wait for the owner now */
  counter(request: CounterRequest): Promise<ModuleCounts>;
  /** what the module adds to the owner's export; null when it registered no provider */
  collectExport(request: DataExportRequest): Promise<DataExport | null>;
  /** the names of things of their owner, whom the request is for; what is gone is left out */
  describeShares(kind: string, request: ShareNamesRequest): Promise<ShareTitle[]>;
  /** the layers the module registered; an isolated host has none until its RPC exists */
  calendarLayers(): Promise<CalendarLayerInfo[]>;
  loadCalendarLayer(id: string, range: CalendarLayerRange): Promise<readonly CalendarLayerItem[]>;
  changeCalendarLayer(
    id: string,
    kind: "move" | "resize",
    change: CalendarLayerChange,
  ): Promise<void>;
  completeCalendarItem(id: string, completion: CalendarLayerCompletion): Promise<void>;
  /** null when the module has no such route */
  handleHttp(request: HttpRequest): Promise<HttpResponse | null>;
  /** loads the data of a view and draws it; the result is the UI schema as plain JSON */
  renderView(id: string, params: unknown, context: ToolCallContext): Promise<RenderedView>;
  runAutomation(key: string, run: AutomationRun): Promise<void>;
  runCommand(name: string, args: string, context: ToolCallContext): Promise<CommandResult>;
  /** the hits of one search provider of the module */
  knowledge(id: string, query: KnowledgeQuery): Promise<KnowledgeAnswer>;
  search(id: string, query: { userId: string; query: string; limit: number }): Promise<SearchHit[]>;
  /** the records of a linkable kind among the ids; what is gone is left out */
  resolveLinkables(
    entity: string,
    request: LinkableResolveRequest,
  ): Promise<readonly LinkableRecord[]>;
  searchLinkables(
    entity: string,
    request: LinkableSearchRequest,
  ): Promise<readonly LinkableRecord[]>;
  evaluateEntity(
    name: string,
    payload: unknown,
    context: ToolCallContext,
  ): Promise<EntityEvaluation>;
  commitEntity(name: string, payload: unknown, context: ToolCallContext): Promise<EntityCommit>;
  /** whether a payload fits the entity's schema, which only the module holds */
  checkEntity(name: string, payload: unknown): Promise<EntityCheck>;
  /** hands a change published elsewhere to the module's `ctx.events.on` handlers of that type */
  deliverEvent(type: string, event: ModuleEvent): Promise<void>;
  callExport(fn: string, args: unknown, caller: ExportCallContext): Promise<unknown>;
  stop(): Promise<void>;
}
