import { type ProviderDefinition, type ProviderFetch, THINKING_LEVELS } from "@mosaic/sdk";
import {
  type FetchAnswer,
  type FetchRequest,
  type HookConnection,
  type HookName,
  type HookStep,
  KEY_PLACEHOLDER,
  type ProviderSpec,
  ProviderSpecSchema,
} from "../provider-wire.ts";

/** A definition as the core can hold it: data, plus the names of the hooks it still has to ask the host for */
export function describeProvider(definition: ProviderDefinition): ProviderSpec {
  const { thinking, requestExtras, billing } = definition;
  // parsed here, so a definition that cannot cross the socket fails the activation with the reason
  return ProviderSpecSchema.parse({
    id: definition.id,
    label: definition.label,
    baseUrl: definition.baseUrl,
    keysUrl: definition.keysUrl,
    options: definition.options,
    reportsCost: definition.reportsCost === true,
    costCurrency: definition.costCurrency,
    limits: definition.limits,
    webSearch: definition.webSearch,
    billing: billing && { unit: billing.unit, label: billing.label },
    thinking: thinking && {
      levels: thinking.levels,
      extras: Object.fromEntries(THINKING_LEVELS.map((level) => [level, thinking.extras(level)])),
      replaysReasoning: thinking.replaysReasoning === true,
    },
    requestExtras: requestExtras && {
      base: requestExtras({}),
      byOption: Object.fromEntries(
        (definition.options ?? []).map(({ key }) => [key, requestExtras({ [key]: true })]),
      ),
    },
    authHeaders: definition.authHeaders?.(KEY_PLACEHOLDER),
    hooks: {
      listModels: definition.listModels !== undefined,
      balance: definition.balance !== undefined,
      guessModel: definition.guessModel !== undefined,
    },
  });
}

interface Pending {
  resolve(response: Response): void;
  reject(error: Error): void;
}

type Outcome = { ok: true; result: unknown } | { ok: false; error: unknown };

const NO_BODY = new Set([204, 205, 304]);

/** `fetch` waits until the core, which holds the key, has made the request */
class Session {
  readonly id = crypto.randomUUID();
  private readonly requests: FetchRequest[] = [];
  private readonly pending = new Map<string, Pending>();
  private outcome: Outcome | undefined;
  private wake: (() => void) | undefined;

  readonly fetch: ProviderFetch = (input, init) => {
    const asked =
      input instanceof Request ? new Request(input, init) : new Request(String(input), init);
    const id = crypto.randomUUID();
    this.requests.push({
      id,
      url: asked.url,
      method: asked.method,
      headers: Object.fromEntries(asked.headers),
    });
    const answered = new Promise<Response>((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
    });
    this.wake?.();
    return answered;
  };

  run(work: Promise<unknown>): void {
    void work.then(
      (result) => this.finish({ ok: true, result }),
      (error: unknown) => this.finish({ ok: false, error }),
    );
  }

  private finish(outcome: Outcome): void {
    this.outcome ??= outcome;
    this.wake?.();
  }

  async next(): Promise<HookStep> {
    for (;;) {
      const outcome = this.outcome;
      if (outcome) {
        if (!outcome.ok) throw outcome.error;
        return { kind: "done", result: outcome.result };
      }
      const request = this.requests.shift();
      if (request) return { kind: "fetch", session: this.id, request };
      const { promise, resolve } = Promise.withResolvers<void>();
      this.wake = resolve;
      await promise;
    }
  }

  answer(id: string, answer: FetchAnswer): void {
    const waiting = this.pending.get(id);
    if (!waiting) throw new Error(`No request ${id} is waiting`);
    this.pending.delete(id);
    if ("error" in answer) {
      waiting.reject(new Error(answer.error));
      return;
    }
    waiting.resolve(
      new Response(NO_BODY.has(answer.status) ? null : answer.body, {
        status: answer.status,
        headers: { "content-type": answer.contentType },
      }),
    );
  }

  abandon(): void {
    const error = new Error("the core gave up on this call");
    for (const waiting of this.pending.values()) waiting.reject(error);
    this.pending.clear();
    this.finish({ ok: false, error });
  }
}

export interface ProviderHooks {
  start(kind: string, hook: HookName, connection: HookConnection): Promise<HookStep>;
  resume(id: string, requestId: string, answer: FetchAnswer): Promise<HookStep>;
  guess(kind: string, model: string): unknown;
  billed(kind: string, usage: object): number | null;
  close(): void;
}

/** The providers a host registered and the hooks of theirs the core is running right now */
export function createProviderHooks(
  definitions: ReadonlyMap<string, ProviderDefinition>,
): ProviderHooks {
  const sessions = new Map<string, { session: Session; timer: ReturnType<typeof setTimeout> }>();

  const definitionOf = (kind: string): ProviderDefinition => {
    const definition = definitions.get(kind);
    if (!definition) throw new Error(`Unknown provider ${kind}`);
    return definition;
  };

  const drop = (id: string): void => {
    const found = sessions.get(id);
    if (!found) return;
    clearTimeout(found.timer);
    sessions.delete(id);
    found.session.abandon();
  };

  const advance = async (session: Session): Promise<HookStep> => {
    try {
      const step = await session.next();
      if (step.kind === "done") drop(session.id);
      return step;
    } catch (error: unknown) {
      drop(session.id);
      throw error;
    }
  };

  return {
    start(kind: string, hook: HookName, connection: HookConnection): Promise<HookStep> {
      const definition = definitionOf(kind);
      if (!definition[hook]) throw new Error(`Provider ${kind} has no ${hook}`);
      const session = new Session();
      // a core that never comes back must not leave the hook waiting for ever
      const timer = setTimeout(() => drop(session.id), connection.timeoutMs * 2);
      sessions.set(session.id, { session, timer });
      const connected = { ...connection, apiKey: "", fetch: session.fetch };
      session.run(
        Promise.resolve(
          hook === "listModels"
            ? definition.listModels?.(connected)
            : definition.balance?.(connected),
        ),
      );
      return advance(session);
    },
    resume(id: string, requestId: string, answer: FetchAnswer): Promise<HookStep> {
      const found = sessions.get(id);
      if (!found) throw new Error("This call is over");
      found.session.answer(requestId, answer);
      return advance(found.session);
    },
    guess(kind: string, model: string): unknown {
      return definitionOf(kind).guessModel?.(model) ?? null;
    },
    billed(kind: string, usage: object): number | null {
      return definitionOf(kind).billing?.read(usage) ?? null;
    },
    close(): void {
      for (const id of sessions.keys()) drop(id);
    },
  };
}
