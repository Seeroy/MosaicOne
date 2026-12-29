/** In-memory ports and a scripted model for tests of the loop: no database, no network */
import {
  type ChatRequest,
  createRoleClient,
  type ModelGateway,
  ProviderRegistry,
  type StreamedMessage,
  type UsageSink,
} from "@mosaic/ai";
import type { ArtifactKind } from "@mosaic/artifacts";
import type { ToolPreview } from "@mosaic/sdk";
import type { AgentEvent } from "../events.ts";
import type { Plan } from "../plan.ts";
import type {
  ArtifactFound,
  ArtifactRef,
  ArtifactSearchOptions,
  ArtifactStore,
  AuditSink,
  ConversationStore,
  EventSink,
  HistoryMessage,
  MemoryFileInfo,
  MemoryStore,
  NewToolCall,
  PlanStore,
  RunStore,
  ToolCallContext,
  ToolCallRecord,
  ToolCallStore,
  ToolHost,
  ToolSpec,
} from "../ports.ts";

export class MemoryToolCalls implements ToolCallStore {
  readonly all = new Map<string, ToolCallRecord>();
  private counter = 0;

  async create(call: NewToolCall): Promise<ToolCallRecord> {
    this.counter += 1;
    const record: ToolCallRecord = {
      id: `tc-${this.counter}`,
      runId: call.runId,
      callId: call.callId,
      name: call.name,
      title: call.title,
      kind: call.kind,
      input: call.input,
      output: call.output ?? null,
      status: call.status,
      preview: call.preview ?? null,
      view: call.view ?? null,
      error: call.error ?? null,
      reversible: call.reversible,
      undoUntil: call.undoUntil ?? null,
      withoutCard: call.withoutCard ?? false,
      broughtContent: call.broughtContent ?? false,
      step: call.step ?? 0,
    };
    this.all.set(record.id, record);
    return record;
  }

  async update(id: string, patch: Parameters<ToolCallStore["update"]>[1]): Promise<ToolCallRecord> {
    const current = this.all.get(id);
    if (!current) throw new Error(`no tool call ${id}`);
    const next = {
      ...current,
      ...(patch.status !== undefined && { status: patch.status }),
      ...(patch.output !== undefined && { output: patch.output }),
      ...(patch.error !== undefined && { error: patch.error }),
      ...(patch.reversible !== undefined && { reversible: patch.reversible }),
      ...(patch.undoUntil !== undefined && { undoUntil: patch.undoUntil }),
      ...(patch.view !== undefined && { view: patch.view }),
    };
    this.all.set(id, next);
    return next;
  }

  async get(id: string): Promise<ToolCallRecord | null> {
    return this.all.get(id) ?? null;
  }
}

export class MemoryEvents implements EventSink {
  readonly events: AgentEvent[] = [];
  async publish(_runId: string, event: AgentEvent): Promise<void> {
    this.events.push(event);
  }
  ofType<T extends AgentEvent["type"]>(type: T): Array<Extract<AgentEvent, { type: T }>> {
    return this.events.filter(
      (event): event is Extract<AgentEvent, { type: T }> => event.type === type,
    );
  }
}

export class MemoryAudit implements AuditSink {
  readonly entries: Array<Parameters<AuditSink["record"]>[0]> = [];
  async record(entry: Parameters<AuditSink["record"]>[0]): Promise<void> {
    this.entries.push(entry);
  }
}

export class MemoryConversation implements ConversationStore {
  readonly added: Array<Parameters<ConversationStore["addAssistantMessage"]>[0]> = [];
  constructor(private readonly messages: HistoryMessage[] = []) {}
  async history(): Promise<HistoryMessage[]> {
    return this.messages;
  }
  async addAssistantMessage(
    message: Parameters<ConversationStore["addAssistantMessage"]>[0],
  ): Promise<{ id: string }> {
    this.added.push(message);
    return { id: `m-${this.added.length}` };
  }
}

export class MemoryRuns implements RunStore {
  state: { running: boolean; result?: Parameters<RunStore["finish"]>[1] } = { running: false };
  async markRunning(): Promise<void> {
    this.state.running = true;
  }
  async finish(_runId: string, result: Parameters<RunStore["finish"]>[1]): Promise<void> {
    this.state.result = result;
  }
}

export const memoryUsageSink = (): UsageSink & { records: unknown[] } => {
  const records: unknown[] = [];
  return { records, record: async (entry) => void records.push(entry) };
};

export interface ScriptedAnswer {
  content?: string;
  reasoning?: string;
  toolCalls?: Array<{ name: string; args: Record<string, unknown> | string }>;
  usage?: { prompt_tokens: number; completion_tokens: number; total_tokens: number };
  /** throw this instead of answering */
  fail?: unknown;
}

export interface ScriptedGateway extends ModelGateway {
  requests: ChatRequest[];
}

/** A model that answers from a list, in order; records every request it receives */
export function scriptedGateway(...answers: ScriptedAnswer[]): ScriptedGateway {
  const role = createRoleClient(
    {
      providerId: "p1",
      kind: "custom",
      baseUrl: "http://localhost:1",
      apiKey: "sk-scripted-key",
      options: {},
      model: "scripted",
      detected: { vision: false, search: false, pdf: false, audio: false },
      overrides: {},
      thinking: null,
      prices: { inputPerM: 1, cachedPerM: null, outputPerM: 2 },
    },
    {
      providers: new ProviderRegistry(),
      guardedFetch: (input, init) => fetch(input, init),
      timeoutMs: 1000,
    },
  );
  const requests: ChatRequest[] = [];
  const queue = [...answers];
  return {
    role,
    requests,
    async complete(request, signal, listener): Promise<StreamedMessage> {
      // the meter is a live object, not a part of what the model is asked
      const { meter: _meter, ...asked } = request;
      requests.push(structuredClone(asked));
      const next = queue.shift();
      if (!next) throw new Error("the scripted model has no answers left");
      if (signal.aborted) throw new DOMException("aborted", "AbortError");
      // an answer that fails may have streamed a part of its text first
      if (next.content) listener?.onText?.(next.content);
      if (next.fail !== undefined) throw next.fail;
      return {
        content: next.content ?? "",
        reasoning: next.reasoning,
        toolCalls: (next.toolCalls ?? []).map((call, index) => ({
          id: `call_${requests.length}_${index}`,
          type: "function" as const,
          function: {
            name: call.name,
            arguments: typeof call.args === "string" ? call.args : JSON.stringify(call.args),
          },
        })),
        usage: next.usage ?? { prompt_tokens: 100, completion_tokens: 20, total_tokens: 120 },
      };
    },
  };
}

export interface FakeTool extends ToolSpec {
  run?(input: unknown): unknown;
  preview?(input: unknown): ToolPreview | null;
}

/** A tool host over plain objects; records what ran and what was undone */
export function fakeToolHost(tools: FakeTool[]): ToolHost & { ran: string[]; undone: string[] } {
  const ran: string[] = [];
  const undone: string[] = [];
  const find = (name: string): FakeTool => {
    const tool = tools.find((candidate) => candidate.name === name);
    if (!tool) throw new Error(`Unknown tool ${name}`);
    return tool;
  };
  return {
    ran,
    undone,
    list: () =>
      tools.map((tool) => ({
        name: tool.name,
        description: tool.description,
        label: tool.label,
        kind: tool.kind,
        reversible: tool.reversible,
        inputSchema: tool.inputSchema,
        ...(tool.unconfirmed !== undefined && { unconfirmed: tool.unconfirmed }),
        ...(tool.keepsCard !== undefined && { keepsCard: tool.keepsCard }),
        ...(tool.reportsBack !== undefined && { reportsBack: tool.reportsBack }),
        ...(tool.alwaysAsks !== undefined && { alwaysAsks: tool.alwaysAsks }),
        ...(tool.ownWordsDecide !== undefined && { ownWordsDecide: tool.ownWordsDecide }),
        ...(tool.bringsContent !== undefined && { bringsContent: tool.bringsContent }),
        ...(tool.sharesWrite !== undefined && { sharesWrite: tool.sharesWrite }),
        ...(tool.group !== undefined && { group: tool.group }),
      })),
    find: (name) => tools.find((tool) => tool.name === name),
    async run(name, input, _context: ToolCallContext) {
      const tool = find(name);
      ran.push(name);
      return tool.run ? tool.run(input) : { ok: true };
    },
    async preview(name, input) {
      const tool = find(name);
      return tool.preview ? tool.preview(input) : null;
    },
    async undo(name) {
      undone.push(name);
      return { undone: true };
    },
  };
}

export class MemoryPlans implements PlanStore {
  plan: Plan | null = null;
  async current(): Promise<Plan | null> {
    return this.plan;
  }
  async saveForRun(_runId: string, plan: Plan | null): Promise<void> {
    this.plan = plan;
  }
}

/** Memory files in a Map, with a version after every write like the real store */
export class MemoryFiles implements MemoryStore {
  readonly files = new Map<
    string,
    {
      content: string;
      always: boolean;
      deleted: boolean;
      versions: Array<{ id: string; content: string }>;
    }
  >();
  private counter = 0;

  async list(): Promise<MemoryFileInfo[]> {
    return [...this.files]
      .filter(([, file]) => !file.deleted)
      .map(([path, file]) => ({
        path,
        summary: file.content.split("\n")[0] ?? "",
        alwaysInContext: file.always,
        size: file.content.length,
      }));
  }
  async read(path: string) {
    const file = this.files.get(path);
    return file && !file.deleted
      ? { path, content: file.content, alwaysInContext: file.always }
      : null;
  }
  async search(query: string) {
    return [...this.files]
      .filter(([, file]) => !file.deleted && file.content.includes(query))
      .map(([path, file]) => ({ path, snippet: file.content }));
  }
  async write(
    path: string,
    content: string,
    options: { source: string; alwaysInContext?: boolean | undefined },
  ) {
    const existing = this.files.get(path);
    const live = existing !== undefined && !existing.deleted;
    this.counter += 1;
    const version = { id: `v${this.counter}`, content };
    const previousVersionId = live ? (existing.versions.at(-1)?.id ?? null) : null;
    this.files.set(path, {
      content,
      always: options.alwaysInContext ?? existing?.always ?? false,
      deleted: false,
      versions: [...(existing?.versions ?? []), version],
    });
    return { created: !live, previousVersionId, versionId: version.id };
  }
  async restore(path: string, versionId: string | null): Promise<void> {
    const file = this.files.get(path);
    if (!file) return;
    if (versionId === null) {
      file.deleted = true;
      return;
    }
    const version = file.versions.find((item) => item.id === versionId);
    if (version) file.content = version.content;
  }
  async remove(path: string): Promise<boolean> {
    const file = this.files.get(path);
    if (!file || file.deleted) return false;
    file.deleted = true;
    return true;
  }
  async forPrompt(budgetChars: number) {
    const live = [...this.files].filter(([, file]) => !file.deleted);
    return {
      always: live
        .filter(([, file]) => file.always)
        .map(([path, file]) => ({ path, content: file.content.slice(0, budgetChars) })),
      toc: live
        .filter(([, file]) => !file.always)
        .map(([path, file]) => ({
          path,
          summary: file.content.split("\n")[0] ?? "",
          alwaysInContext: false,
          size: file.content.length,
        })),
    };
  }
}

/** Artifacts in a Map, with every version kept like the real library */
export class MemoryArtifacts implements ArtifactStore {
  readonly items = new Map<
    string,
    {
      kind: ArtifactKind;
      title: string;
      versions: string[];
      trashed: boolean;
      tags?: string[];
    }
  >();
  private counter = 0;

  private refOf(id: string): ArtifactRef {
    const item = this.items.get(id);
    if (!item) throw new Error(`no artifact ${id}`);
    return { id, title: item.title, kind: item.kind, version: item.versions.length };
  }

  async create(input: {
    kind: ArtifactKind;
    title: string;
    content: string;
  }): Promise<ArtifactRef> {
    this.counter += 1;
    const id = `00000000-0000-4000-8000-${String(this.counter).padStart(12, "0")}`;
    this.items.set(id, {
      kind: input.kind,
      title: input.title,
      versions: [input.content],
      trashed: false,
    });
    return this.refOf(id);
  }
  async update(
    id: string,
    input: { content: string; title?: string | undefined },
  ): Promise<ArtifactRef> {
    const item = this.items.get(id);
    if (!item) throw new Error(`no artifact ${id}`);
    item.versions.push(input.content);
    if (input.title !== undefined) item.title = input.title;
    return this.refOf(id);
  }
  async read(id: string, version?: number) {
    const item = this.items.get(id);
    const text = item?.versions[(version ?? item.versions.length) - 1];
    if (!item || item.trashed || text === undefined) return null;
    return { ref: this.refOf(id), text, mime: "text/markdown", size: text.length };
  }
  async search(query: string, options: ArtifactSearchOptions): Promise<ArtifactFound[]> {
    return [...this.items]
      .filter(([, item]) => !item.trashed && (options.kind ?? item.kind) === item.kind)
      .filter(([, item]) => item.title.includes(query) || item.versions.at(-1)?.includes(query))
      .filter(([, item]) => options.tag === undefined || item.tags?.includes(options.tag))
      .slice(0, options.limit)
      .map(([id, item]) => ({
        ...this.refOf(id),
        snippet: item.versions.at(-1) ?? null,
        tags: item.tags ?? [],
        addedAt: "2026-12-01T00:00:00.000Z",
      }));
  }
  async labels(id: string) {
    const item = this.items.get(id);
    return !item || item.trashed ? null : { title: item.title, tags: item.tags ?? [] };
  }
  async label(
    id: string,
    patch: { title?: string | undefined; tags?: readonly string[] | undefined },
  ): Promise<void> {
    const item = this.items.get(id);
    if (!item) throw new Error(`no artifact ${id}`);
    if (patch.title !== undefined) item.title = patch.title;
    if (patch.tags !== undefined) item.tags = [...patch.tags];
  }
  async restoreVersion(id: string, version: number): Promise<ArtifactRef> {
    const item = this.items.get(id);
    const text = item?.versions[version - 1];
    if (!item || text === undefined) throw new Error(`no version ${version} of ${id}`);
    item.versions.push(text);
    return this.refOf(id);
  }
  async trash(id: string): Promise<void> {
    const item = this.items.get(id);
    if (item) item.trashed = true;
  }
}
