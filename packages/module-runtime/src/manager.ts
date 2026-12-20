import { type LinkKind, moduleToolGroup, type ToolGroup } from "@mosaic/agent";
import type { DomainEvent } from "@mosaic/events";
import {
  type BriefRequest,
  type BriefSection,
  type CalendarLayerChange,
  type CalendarLayerCompletion,
  type CalendarLayerItem,
  type CalendarLayerRange,
  type CommandResult,
  type CounterRequest,
  type DataExportRequest,
  type ShareTitle,
  type Expectation,
  type ExpectationRequest,
  type HttpRequest,
  type HttpResponse,
  type KnowledgeQuery,
  type KnowledgeRecord,
  type LinkableRecord,
  type LinkableResolveRequest,
  type LinkableSearchRequest,
  ManifestSchema,
  type ModuleGuide,
  parseRefType,
  type SearchHit,
  type ToolPreview,
} from "@mosaic/sdk";
import { noteSharedWriters, openingShares, RequestContext, shareOpening } from "@mosaic/core";
import { Logger } from "@nestjs/common";
import { z } from "zod";
import { type IntakeTarget, intakeTarget, type ModuleRecord } from "./asks.ts";
import { entityPath, type ModuleContribution } from "./contributions.ts";
import type { ModuleCounts } from "./ctx/outcome-shapes.ts";
import type { ModuleCaller } from "./gateway-services.ts";
import { HostInstance } from "./host/host-instance.ts";
import type {
  AutomationInfo,
  AutomationRun,
  CalendarLayerInfo,
  EntityCheck,
  EntityCommit,
  EntityEvaluation,
  ModuleInstance,
  RenderedView,
  RouteInfo,
  ShareNamesRequest,
  ToolCallContext,
  ToolInfo,
} from "./instance.ts";
import { admit, givenTo, type ModuleAccess, OPEN_ACCESS } from "./manager/access.ts";
import { knowledgeOfModules, searchModules } from "./manager/ask-providers.ts";
import { contributionOfInstance } from "./manager/contribution-of-instance.ts";
import { deliverToSubscribers, hasSubscriber } from "./manager/events.ts";
import {
  gatherBrief,
  gatherCalendarLayers,
  gatherCounters,
  gatherExpectations,
  gatherExports,
  type ModuleExport,
} from "./manager/gather.ts";
import { loadGuide } from "./manager/guides.ts";
import {
  explainModuleError,
  loadErrorBook,
  type ModuleErrorBook,
} from "./manager/module-errors.ts";
import { HostProviders } from "./manager/host-providers.ts";
import { inspectInstance } from "./manager/inspect-instance.ts";
import { linkKindsOf, resolveOfModules, searchOfModules } from "./manager/linkables.ts";
import { moduleCaller } from "./manager/module-caller.ts";
import { namesOfShares, type ShareKind, shareKindsOf } from "./manager/shares.ts";
import type { ManagerOptions } from "./manager/options.ts";
import { startInstance } from "./manager/start-instance.ts";
import { fileInside } from "./manager/package-file.ts";
import { ownArtifactOnly } from "./manager/tool-artifact.ts";
import { packageDir } from "./paths.ts";

const StoredRef = z.object({ type: z.string(), id: z.string().min(1) });

/** the message with its cause, as `last_error` shows why a package did not start */
const failureOf = (error: unknown): string => {
  if (!(error instanceof Error)) return String(error);
  return error.cause instanceof Error ? `${error.message}: ${error.cause.message}` : error.message;
};

/** what the packages of a map are worth to the user in context */
const shown = <Value>(bySlug: ReadonlyMap<string, Value>): Value[] =>
  [...bySlug].flatMap(([slug, value]) => (RequestContext.hasModule(slug) ? [value] : []));

export interface ActiveModuleView {
  slug: string;
  where: ModuleInstance["where"];
  tools: ToolInfo[];
}

/** Activates installed packages according to their trust tier and routes tool and HTTP calls to them */
export class ModuleManager {
  private readonly guides = new Map<string, ModuleGuide>();
  private readonly errorBooks = new Map<string, ModuleErrorBook>();
  private readonly groups = new Map<string, ToolGroup>();
  private readonly instances = new Map<string, ModuleInstance>();
  private readonly toolOwners = new Map<string, string>();
  private readonly toolInfos = new Map<string, ToolInfo>();

  private readonly contributionsBySlug = new Map<string, ModuleContribution>();
  /** the routes of a module whose success counts as a call of a write tool */
  private readonly recordingRoutes = new Map<string, RouteInfo[]>();
  private readonly hostProviders: HostProviders;
  private readonly moduleCaller: ModuleCaller;

  private readonly started = Promise.withResolvers<void>();
  private readonly listeners = new Set<() => void>();
  private readonly recordListeners = new Set<(record: ModuleRecord) => Promise<void>>();

  private readonly access: ModuleAccess;

  constructor(private readonly options: ManagerOptions) {
    this.access = options.access ?? OPEN_ACCESS;
    this.hostProviders = new HostProviders(options);
    this.moduleCaller = moduleCaller(
      this.contributionsBySlug,
      this.instances,
      options.prisma,
      this.access,
    );
  }

  /** null for the core's own kinds of reference and for a thing no active module shows */
  linkOf(ref: unknown): string | null {
    const parsed = StoredRef.safeParse(ref);
    if (!parsed.success) return null;
    const named = parseRefType(parsed.data.type);
    return named
      ? entityPath(this.contributionsBySlug.values(), { ...named, id: parsed.data.id })
      : null;
  }

  /** Resolves when the first activation of installed modules has finished, whatever its outcome */
  whenReady(): Promise<void> {
    return this.started.promise;
  }

  /** Told after a module came or went, so what mirrors the contributions elsewhere can follow */
  onContributionsChange(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private contributionsChanged(): void {
    for (const listener of this.listeners) listener();
  }

  async activateAll(): Promise<void> {
    try {
      await this.activateInstalled();
    } finally {
      this.started.resolve();
    }
  }

  private async activateInstalled(): Promise<void> {
    const rows = await this.options.prisma.modulePackage.findMany({
      where: { status: { in: ["installed", "active"] } },
    });
    for (const row of rows) await this.activateRecording(row.slug);
  }

  /** whether the worker runs this module and the process only connects to it, so its status is the worker's to write */
  async follows(slug: string): Promise<boolean> {
    if (this.options.hosts.mode !== "attach") return false;
    const row = await this.options.prisma.modulePackage.findUnique({ where: { slug } });
    return row?.trust === "isolated";
  }

  /** a failing module is recorded in `last_error` and does not stop the rest */
  async activateRecording(slug: string): Promise<ActiveModuleView | null> {
    try {
      return await this.activate(slug);
    } catch (error: unknown) {
      new Logger(`mod:${slug}`).warn(`activation failed: ${failureOf(error)}`);
      if (await this.follows(slug)) return null;
      await this.options.prisma.modulePackage.update({
        where: { slug },
        data: {
          status: "error",
          lastError: failureOf(error),
        },
      });
      return null;
    }
  }

  async activate(slug: string): Promise<ActiveModuleView> {
    await this.deactivate(slug);
    const row = await this.options.prisma.modulePackage.findUniqueOrThrow({ where: { slug } });
    const manifest = ManifestSchema.parse(row.manifest);
    const { instance, grants, dir } = await startInstance(
      this.options,
      this.moduleCaller,
      row,
      manifest,
    );
    let inspected: Awaited<ReturnType<typeof inspectInstance>>;
    try {
      inspected = await inspectInstance(instance, manifest, grants);
      if (instance instanceof HostInstance) {
        this.hostProviders.register(grants, inspected.description.providers, instance);
      }
    } catch (error: unknown) {
      this.hostProviders.drop(slug);
      await instance.stop();
      throw error;
    }
    const { description, layers } = inspected;
    for (const tool of description.tools) {
      this.toolOwners.set(tool.name, slug);
      this.toolInfos.set(tool.name, tool);
    }
    this.recordingRoutes.set(
      slug,
      description.routes.filter((route) => route.records !== null),
    );
    this.contributionsBySlug.set(
      slug,
      contributionOfInstance(row, manifest, instance, description, layers),
    );
    this.instances.set(slug, instance);
    this.errorBooks.set(slug, await loadErrorBook(slug, dir, manifest));
    this.groups.set(slug, moduleToolGroup(manifest));
    this.contributionsChanged();
    const guide = await loadGuide(slug, dir, manifest);
    if (guide) this.guides.set(slug, guide);
    if (!(await this.follows(slug))) {
      await this.options.prisma.modulePackage.update({
        where: { slug },
        data: { status: "active", lastError: null },
      });
    }
    return { slug, where: instance.where, tools: description.tools };
  }

  /** What active modules tell the agent about themselves, for the system prompt and `get_help` */
  skills(): ModuleGuide[] {
    return shown(this.guides);
  }

  /** how the tools of each active module are described to the agent when it loads them by group */
  toolGroups(): ToolGroup[] {
    return shown(this.groups);
  }

  async deactivate(slug: string): Promise<void> {
    this.guides.delete(slug);
    this.errorBooks.delete(slug);
    this.groups.delete(slug);
    const instance = this.instances.get(slug);
    if (!instance) return;
    this.instances.delete(slug);
    this.contributionsBySlug.delete(slug);
    this.recordingRoutes.delete(slug);
    this.contributionsChanged();
    this.hostProviders.drop(slug);
    for (const [name, owner] of this.toolOwners) {
      if (owner !== slug) continue;
      this.toolOwners.delete(name);
      this.toolInfos.delete(name);
    }
    await instance.stop();
  }

  async stopAll(): Promise<void> {
    await Promise.all([...this.instances.keys()].map((slug) => this.deactivate(slug)));
  }

  instance(slug: string): ModuleInstance | undefined {
    return this.instances.get(slug);
  }

  listTools(): ToolInfo[] {
    return [...this.toolInfos.values()].filter((tool) => this.toolInfo(tool.name) !== undefined);
  }

  /** Told after a write tool of a module has run; a listener that fails costs nothing of the write */
  onRecord(listener: (record: ModuleRecord) => Promise<void>): () => void {
    this.recordListeners.add(listener);
    return () => this.recordListeners.delete(listener);
  }

  private recorded(record: ModuleRecord): void {
    for (const listener of this.recordListeners) {
      void listener(record).catch((error: unknown) =>
        new Logger(`mod:${record.slug}`).warn(`record listener failed: ${String(error)}`),
      );
    }
  }

  async callTool(name: string, input: unknown, context: ToolCallContext): Promise<unknown> {
    const instance = await this.owner(name, context.userId);
    const owner = instance.slug;
    const run = (): Promise<unknown> =>
      this.explained(owner, instance.runTool(name, input, this.passed(owner, name, context)));
    // a tool that names no shared target never gets a writing grant, whoever called it
    const opening = shareOpening();
    // a read of a module somebody else may write into returns their words, so it counts as outside content
    if (this.toolInfos.get(name)?.kind === "read")
      await noteSharedWriters(this.options.prisma, {
        ownerId: context.userId,
        space: owner,
        // what a person wrote before being blocked is still foreign text, as in the calendar
      });
    const result =
      opening?.write && this.toolInfos.get(name)?.sharesWrite !== true
        ? await openingShares({ ...opening, write: false }, run)
        : await run();
    this.markSeen(instance, owner);
    if (this.toolInfos.get(name)?.kind === "write")
      this.recorded({ slug: owner, tool: name, input, result, context });
    return ownArtifactOnly(result, owner, context.userId, this.options.artifactLibrary);
  }

  /** a host reports nothing back, so a call it ran with a grant open counts as having seen what was shared */
  private markSeen(instance: ModuleInstance, slug: string): void {
    const seen = shareOpening()?.seen;
    if (!seen || instance.where !== "host") return;
    if (this.contributions().some((item) => item.slug === slug && item.shares.length > 0))
      seen.opened = true;
  }

  /** The intake a reference of a module names, while the module that records it is active */
  intakeTarget(source: string, reference: string): IntakeTarget | null {
    return intakeTarget(
      new Map(this.contributions().map((contribution) => [contribution.slug, contribution])),
      (name) => this.toolInfo(name),
      source,
      reference,
    );
  }

  async expectations(request: ExpectationRequest): Promise<Array<Expectation & { slug: string }>> {
    return gatherExpectations(await this.instancesOf(request.userId), request);
  }

  async previewTool(
    name: string,
    input: unknown,
    context: ToolCallContext,
  ): Promise<ToolPreview | null> {
    const instance = await this.owner(name, context.userId);
    return this.explained(
      instance.slug,
      instance.previewTool(name, input, this.passed(instance.slug, name, context)),
    );
  }

  async summarizeTool(
    name: string,
    input: unknown,
    context: ToolCallContext,
  ): Promise<string | null> {
    return (await this.owner(name, context.userId)).summarizeTool(name, input, context);
  }

  async undoTool(name: string, input: unknown, context: ToolCallContext): Promise<unknown> {
    const instance = await this.owner(name, context.userId);
    return this.explained(instance.slug, instance.undoTool(name, input, context));
  }

  /** what the code of a module threw, in the words the module declared for it */
  private explained<Result>(slug: string, call: Promise<Result>): Promise<Result> {
    return call.catch((error: unknown) => {
      throw explainModuleError(slug, this.errorBooks.get(slug), error);
    });
  }

  /** the pass to the files of the talk, made here and never taken from the caller; a lookup gets none */
  private passed(slug: string, tool: string, context: ToolCallContext): ToolCallContext {
    const pass =
      this.toolInfos.get(tool)?.lookup === true
        ? undefined
        : this.options.attachments?.scope(slug, context);
    return { ...context, attachmentPass: pass };
  }

  toolInfo(name: string): ToolInfo | undefined {
    const owner = this.toolOwners.get(name);
    if (owner !== undefined && !RequestContext.hasModule(owner)) return undefined;
    return this.toolInfos.get(name);
  }

  private async owner(name: string, userId: string): Promise<ModuleInstance> {
    const slug = this.toolOwners.get(name);
    const instance = slug === undefined ? undefined : this.instances.get(slug);
    if (!instance) throw new Error(`Unknown tool ${name}`);
    await admit(this.access, userId, instance.slug);
    return instance;
  }

  private instancesOf(userId: string): Promise<Map<string, ModuleInstance>> {
    return givenTo(this.access, userId, this.instances);
  }

  private async contributionsOf(userId: string): Promise<ModuleContribution[]> {
    const hidden = await this.access.hidden(userId);
    return this.contributions().filter((contribution) => !hidden.has(contribution.slug));
  }

  async briefSections(request: BriefRequest): Promise<Array<BriefSection & { slug: string }>> {
    return gatherBrief(await this.instancesOf(request.userId), request);
  }

  async counters(
    request: CounterRequest,
  ): Promise<Array<{ slug: string; count: number; sections: ModuleCounts["sections"] }>> {
    return gatherCounters(await this.instancesOf(request.userId), request);
  }

  /** an export holds all the account wrote, also with packages that are hidden from it by now */
  collectExports(request: DataExportRequest): Promise<ModuleExport[]> {
    return gatherExports(this.instances, request);
  }

  /** what the packages given to the account let it share */
  async shareKinds(userId: string): Promise<ShareKind[]> {
    return shareKindsOf(await this.contributionsOf(userId));
  }

  /** names of things of `userId`, their owner */
  describeShares(slug: string, kind: string, request: ShareNamesRequest): Promise<ShareTitle[]> {
    return namesOfShares(this.access, this.instances.get(slug), kind, request);
  }

  calendarLayers(): Promise<Array<CalendarLayerInfo & { slug: string; key: string }>> {
    return gatherCalendarLayers(
      new Map([...this.instances].filter(([slug]) => RequestContext.hasModule(slug))),
    );
  }

  /** What one layer puts on the calendar in a period; a layer that fails is an error for the caller to show */
  async loadCalendarLayer(
    key: string,
    range: CalendarLayerRange,
  ): Promise<readonly CalendarLayerItem[]> {
    const { instance, id } = await this.layerOwner(key, range.userId);
    return instance.loadCalendarLayer(id, range);
  }

  /** A drag or a stretch of an item of a layer, handed to the module that owns it */
  async changeCalendarLayer(
    key: string,
    kind: "move" | "resize",
    change: CalendarLayerChange,
  ): Promise<void> {
    const { instance, id } = await this.layerOwner(key, change.userId);
    await instance.changeCalendarLayer(id, kind, change);
  }

  async completeCalendarItem(key: string, completion: CalendarLayerCompletion): Promise<void> {
    const { instance, id } = await this.layerOwner(key, completion.userId);
    await instance.completeCalendarItem(id, completion);
  }

  /** The command of the bot some active module registered under this name; null when there is none */
  async runCommand(
    command: string,
    args: string,
    context: ToolCallContext,
  ): Promise<{ slug: string; result: CommandResult } | null> {
    for (const contribution of await this.contributionsOf(context.userId)) {
      const { slug } = contribution;
      const found = contribution.commands.find((candidate) => candidate.command === command);
      if (found) {
        const result = this.active(slug).runCommand(found.name, args, context);
        return { slug, result: await this.explained(slug, result) };
      }
    }
    return null;
  }

  /** the package that would take a command, whoever types it: to say why it does nothing for them */
  commandOwner(command: string): string | null {
    return (
      [...this.contributionsBySlug.values()].find((contribution) =>
        contribution.commands.some((candidate) => candidate.command === command),
      )?.slug ?? null
    );
  }

  private async layerOwner(
    key: string,
    userId: string,
  ): Promise<{ instance: ModuleInstance; id: string }> {
    const dot = key.indexOf(".");
    const instance = dot < 0 ? undefined : this.instances.get(key.slice(0, dot));
    if (!instance) throw new Error(`Unknown calendar layer ${key}`);
    await admit(this.access, userId, instance.slug);
    return { instance, id: key.slice(dot + 1) };
  }

  /** What every active module adds to the hub, in slug order: the one place the screens and the core read from */
  contributions(): ModuleContribution[] {
    return [...this.contributionsBySlug.values()]
      .filter((contribution) => RequestContext.hasModule(contribution.slug))
      .toSorted((a, b) => a.slug.localeCompare(b.slug));
  }

  contribution(slug: string): ModuleContribution | undefined {
    return RequestContext.hasModule(slug) ? this.contributionsBySlug.get(slug) : undefined;
  }

  /** The automations of every active module, to be put on the owner's clock and listed in settings */
  automations(): Array<AutomationInfo & { slug: string }> {
    return this.contributions().flatMap((contribution) =>
      contribution.automations.map((automation) => ({ ...automation, slug: contribution.slug })),
    );
  }

  private active(slug: string): ModuleInstance {
    const instance = this.instances.get(slug);
    if (!instance) throw new Error(`Module ${slug} is not active`);
    return instance;
  }

  async runAutomation(slug: string, key: string, run: AutomationRun): Promise<void> {
    await admit(this.access, run.userId, slug);
    const automation = this.contributionsBySlug
      .get(slug)
      ?.automations.find((candidate) => candidate.key === key);
    if (!automation) throw new Error(`Module ${slug} has no automation ${key}`);
    return this.active(slug).runAutomation(key, run);
  }

  /** A view by its id `<slug>.<name>`, loaded for the owner and drawn as UI schema */
  async renderView(
    viewId: string,
    params: unknown,
    context: ToolCallContext,
  ): Promise<RenderedView> {
    const slug = viewId.split(".")[0] ?? "";
    await admit(this.access, context.userId, slug);
    return this.explained(slug, this.active(slug).renderView(viewId, params, context));
  }

  async evaluateEntity(
    slug: string,
    name: string,
    payload: unknown,
    context: ToolCallContext,
  ): Promise<EntityEvaluation> {
    await admit(this.access, context.userId, slug);
    return this.explained(slug, this.active(slug).evaluateEntity(name, payload, context));
  }

  async commitEntity(
    slug: string,
    name: string,
    payload: unknown,
    context: ToolCallContext,
  ): Promise<EntityCommit> {
    await admit(this.access, context.userId, slug);
    const saved = await this.explained(
      slug,
      this.active(slug).commitEntity(name, payload, context),
    );
    const tool = this.contributionsBySlug
      .get(slug)
      ?.entities.find((entity) => entity.name === name)?.recordedAs;
    if (tool && !saved.updated)
      this.recorded({ slug, tool, input: payload, result: saved, context });
    return saved;
  }

  checkEntity(slug: string, name: string, payload: unknown): Promise<EntityCheck> {
    return this.active(slug).checkEntity(name, payload);
  }

  async search(request: {
    userId: string;
    query: string;
    limit: number;
  }): Promise<Array<{ provider: string; slug: string; title: string; hits: SearchHit[] }>> {
    const given = await this.contributionsOf(request.userId);
    return searchModules(given, (slug) => this.active(slug), request);
  }

  async knowledge(
    request: KnowledgeQuery,
  ): Promise<Array<{ slug: string; records: KnowledgeRecord[]; total: number }>> {
    const given = await this.contributionsOf(request.userId);
    return knowledgeOfModules(given, (slug) => this.active(slug), request);
  }

  linkKinds(): LinkKind[] {
    return linkKindsOf(this.contributions());
  }

  async resolveRecords(
    type: string,
    request: LinkableResolveRequest,
  ): Promise<LinkableRecord[] | null> {
    const given = await this.contributionsOf(request.userId);
    return resolveOfModules(given, (slug) => this.active(slug), type, request);
  }

  async searchRecords(
    type: string,
    request: LinkableSearchRequest,
  ): Promise<LinkableRecord[] | null> {
    const given = await this.contributionsOf(request.userId);
    return searchOfModules(given, (slug) => this.active(slug), type, request);
  }

  /** Whether any active module listens to this event; the relay asks before it queues a job */
  wantsEvent(event: DomainEvent): boolean {
    return hasSubscriber(this.contributionsBySlug, event);
  }

  /** a failing handler fails the job, so the bus retries it */
  async deliverEvent(event: DomainEvent): Promise<string[]> {
    return deliverToSubscribers(
      this.contributionsBySlug,
      (slug) => this.active(slug),
      event,
      await this.access.hidden(event.userId),
    );
  }

  async handleHttp(slug: string, request: HttpRequest): Promise<HttpResponse | null> {
    await admit(this.access, request.userId, slug);
    const instance = this.instances.get(slug);
    const reply = instance ? await this.explained(slug, instance.handleHttp(request)) : null;
    const tool = this.recordingRoutes
      .get(slug)
      ?.find((route) => route.method === request.method && route.path === request.path)?.records;
    if (tool && reply && reply.status >= 200 && reply.status < 300) {
      const { userId, locale, timeZone } = request;
      this.recorded({
        slug,
        tool,
        input: request.body,
        result: reply.body,
        context: { userId, locale, timeZone },
      });
    }
    return reply;
  }

  /** throws why the package does nothing for the account; for what is asked before any of its code */
  admitted(userId: string, slug: string): Promise<void> {
    return admit(this.access, userId, slug);
  }

  /** Absolute path of a file inside the active package (or of its `within` folder), or null when it is not there */
  async packageFile(slug: string, relative: string, within = ""): Promise<string | null> {
    const row = await this.options.prisma.modulePackage.findUnique({ where: { slug } });
    return row
      ? fileInside(packageDir(this.options.dataDir, slug, row.sha256), relative, within)
      : null;
  }
}
