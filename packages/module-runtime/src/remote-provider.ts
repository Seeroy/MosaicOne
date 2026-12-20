import { AppError, RequestContext } from "@mosaic/core";
import type {
  ProviderConnection,
  ProviderDefinition,
  ProviderFetch,
  ProviderModel,
  ThinkingLevel,
} from "@mosaic/sdk";
import type { ModuleAccess } from "./gateway-services.ts";
import type { ModuleGrants } from "./grants.ts";
import { ModuleGrantErrors } from "./owner-grants.ts";
import {
  type FetchAnswer,
  type FetchRequest,
  type HookName,
  KEY_PLACEHOLDER,
  ProviderBalanceSchema,
  type ProviderHost,
  ProviderModelSchema,
  providerModelOf,
  type ProviderSpec,
} from "./provider-wire.ts";
import { z } from "zod";

// the core holds the key and makes every request itself, only while the owner's grant stands (ADR-0039)

/** What the AI layer needs beyond the definition, because these hooks cannot be plain functions here */
export interface ProviderHooks {
  /** wraps the fetch of a connection: every request that carries the key goes through it */
  guard(fetch: ProviderFetch, baseUrl: string): ProviderFetch;
  guessModel?: ((id: string) => Promise<ProviderModel | null>) | undefined;
  billed?: ((usage: object) => Promise<number | null>) | undefined;
}

export interface RemoteProviderOptions {
  module: ModuleGrants;
  spec: ProviderSpec;
  host: ProviderHost;
  granted(): Promise<boolean>;
  audit(entry: ModuleAccess): Promise<void>;
}

const MAX_REQUESTS = 20;
const MAX_BODY_CHARS = 2_000_000;
const READS = new Set(["GET", "HEAD"]);

const addressOf = (input: Parameters<ProviderFetch>[0]): URL =>
  new URL(input instanceof Request ? input.url : String(input));

const escaped = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** A provider that echoes the key back must not hand it to the module that way */
const withoutKey = (body: string, key: string): string =>
  key === "" ? body : body.replace(new RegExp(escaped(key), "gi"), "[redacted]");

/** The address a provider of an isolated module may have: fixed, and on a host its manifest lists */
function declaredAddress(module: ModuleGrants, spec: ProviderSpec): URL {
  if (spec.baseUrl === null) {
    throw new Error(`Provider ${spec.id} needs a fixed address in an isolated module`);
  }
  const url = new URL(spec.baseUrl);
  const listed = module.permissions.network;
  if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) {
    throw new Error(`Provider ${spec.id} needs a plain http(s) address`);
  }
  if (!listed.includes(url.host) && !listed.includes(url.hostname)) {
    throw new Error(`Provider ${spec.id} calls ${url.host}, add it to permissions.network`);
  }
  return url;
}

const merged = (parts: ReadonlyArray<Record<string, unknown>>): Record<string, unknown> =>
  Object.assign({}, ...parts);

export function remoteProvider(options: RemoteProviderOptions): {
  definition: ProviderDefinition;
  hooks: ProviderHooks;
} {
  const { module, spec, host } = options;
  if (!module.permissions.aiProvider) {
    throw new Error(`${module.slug} has no permissions.aiProvider, it cannot add AI providers`);
  }
  const address = declaredAddress(module, spec);

  const authHeaders = (apiKey: string): Record<string, string> =>
    spec.authHeaders
      ? Object.fromEntries(
          Object.entries(spec.authHeaders).map(([name, value]) => [
            name,
            value.replaceAll(KEY_PLACEHOLDER, apiKey),
          ]),
        )
      : { Authorization: `Bearer ${apiKey}` };

  const record = async (action: string, entry: Partial<ModuleAccess>): Promise<void> => {
    // calls made for nobody (a start-up check) have no owner to show the line to
    const userId = RequestContext.current()?.userId;
    if (userId === undefined) return;
    await options.audit({
      userId,
      action: `ai.providers.${action}`,
      resourceType: "ai_provider",
      resourceName: spec.id,
      ...entry,
    });
  };

  const authorize = async (): Promise<void> => {
    if (await options.granted()) return;
    throw new AppError(ModuleGrantErrors.MODULE_GRANT_REQUIRED, {
      params: { module: module.slug, grant: "aiProvider" },
    });
  };

  const confine = (url: URL): void => {
    if (url.origin === address.origin) return;
    throw new AppError(ModuleGrantErrors.MODULE_PROVIDER_ADDRESS, {
      params: { module: module.slug, address: address.origin },
    });
  };

  const guard = (fetch: ProviderFetch, baseUrl: string): ProviderFetch => {
    return async (input, init) => {
      try {
        await authorize();
        // both: the stored address of the connection and the one this very request goes to
        confine(new URL(baseUrl));
        confine(addressOf(input));
      } catch (error: unknown) {
        await record("request", { error: error instanceof Error ? error.message : String(error) });
        throw error;
      }
      // a redirect would carry the key to an address nobody looked at
      return fetch(input, { ...init, redirect: "error" });
    };
  };

  /** One request a hook asked for: reads only, to the declared address, with the key added here */
  const perform = async (
    request: FetchRequest,
    connection: ProviderConnection,
  ): Promise<FetchAnswer> => {
    const method = request.method.toUpperCase();
    if (!READS.has(method)) {
      throw new Error(`a hook of ${spec.id} may only read, it asked for ${method}`);
    }
    const url = new URL(request.url);
    confine(url);
    const headers = new Headers(request.headers);
    headers.delete("authorization");
    headers.delete("cookie");
    headers.delete("host");
    for (const [name, value] of Object.entries(authHeaders(connection.apiKey))) {
      headers.set(name, value);
    }
    const response = await connection.fetch(url, {
      method,
      headers,
      signal: AbortSignal.timeout(connection.timeoutMs),
    });
    const body = await response.text();
    if (body.length > MAX_BODY_CHARS) throw new Error("the answer of the provider is too large");
    return {
      status: response.status,
      contentType: response.headers.get("content-type") ?? "application/json",
      body: withoutKey(body, connection.apiKey),
    };
  };

  const converse = async (
    hook: HookName,
    connection: ProviderConnection,
    asked: string[],
  ): Promise<unknown> => {
    await authorize();
    confine(new URL(connection.baseUrl));
    let step = await host.providerStart(spec.id, hook, {
      baseUrl: connection.baseUrl,
      options: connection.options,
      timeoutMs: connection.timeoutMs,
    });
    while (step.kind === "fetch") {
      const { session, request } = step;
      try {
        if (asked.length >= MAX_REQUESTS) throw new Error(`${hook} asked for too many requests`);
        asked.push(`${request.method} ${new URL(request.url).pathname}`);
        step = await host.providerResume(session, request.id, await perform(request, connection));
      } catch (error: unknown) {
        // the hook is told so it can end; the reason of the core is the one that counts
        await host
          .providerResume(session, request.id, { error: "the request was not made" })
          .catch(() => undefined);
        throw error;
      }
    }
    return step.result;
  };

  const runHook = async (hook: HookName, connection: ProviderConnection): Promise<unknown> => {
    const asked: string[] = [];
    try {
      const result = await converse(hook, connection, asked);
      await record(hook, { details: { requests: asked } });
      return result;
    } catch (error: unknown) {
      await record(hook, {
        details: { requests: asked },
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  };

  const { thinking, requestExtras, billing } = spec;
  const definition: ProviderDefinition = {
    id: spec.id,
    label: spec.label,
    baseUrl: address.href.replace(/\/+$/, ""),
    // the owner cannot point the key of such a provider anywhere else
    editableUrl: false,
    reportsCost: spec.reportsCost,
    ...(spec.costCurrency !== undefined && { costCurrency: spec.costCurrency }),
    authHeaders,
    ...(spec.keysUrl !== undefined && { keysUrl: spec.keysUrl }),
    ...(spec.options && { options: spec.options }),
    ...(spec.limits && {
      limits: {
        ...(spec.limits.requestsPerMinute !== undefined && {
          requestsPerMinute: spec.limits.requestsPerMinute,
        }),
        ...(spec.limits.concurrency !== undefined && { concurrency: spec.limits.concurrency }),
      },
    }),
    ...(spec.webSearch !== undefined && { webSearch: spec.webSearch }),
    // `read` is replaced by `hooks.billed`, which can wait for the host
    ...(billing && { billing: { ...billing, read: () => null } }),
    ...(thinking && {
      thinking: {
        levels: thinking.levels,
        extras: (level: ThinkingLevel) => thinking.extras[level] ?? {},
        replaysReasoning: thinking.replaysReasoning,
      },
    }),
    ...(requestExtras && {
      requestExtras: (chosen: Record<string, boolean>) =>
        merged([
          requestExtras.base,
          ...Object.entries(requestExtras.byOption)
            .filter(([key]) => chosen[key] === true)
            .map(([, extras]) => extras),
        ]),
    }),
    ...(spec.hooks.listModels && {
      listModels: async (connection: ProviderConnection) =>
        z
          .array(ProviderModelSchema)
          .max(2000)
          .parse(await runHook("listModels", connection))
          .map(providerModelOf),
    }),
    ...(spec.hooks.balance && {
      balance: async (connection: ProviderConnection) =>
        ProviderBalanceSchema.parse(await runHook("balance", connection)),
    }),
  };

  return {
    definition,
    hooks: {
      guard,
      ...(spec.hooks.guessModel && {
        // a host that cannot say leaves the model to the guess of the core
        guessModel: async (id: string) => {
          const found = ProviderModelSchema.safeParse(
            await host.providerGuess(spec.id, id).catch(() => null),
          );
          return found.success ? { ...providerModelOf(found.data), id } : null;
        },
      }),
      ...(billing && {
        // an unknown charge is "not reported", never a reason to lose the answer
        billed: async (usage: object) => {
          const read = z
            .number()
            .nonnegative()
            .safeParse(await host.providerBilled(spec.id, usage).catch(() => null));
          return read.success ? read.data : null;
        },
      }),
    },
  };
}
