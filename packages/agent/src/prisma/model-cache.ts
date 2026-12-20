import {
  AiErrors,
  CachedModelsSchema,
  type Connection,
  connectionFetch,
  detectedOf,
  type EndpointGuard,
  type ModelOption,
  type ProviderAdapter,
  type ProviderOptions,
  type ProviderRegistry,
  ProviderOptionsSchema,
  ProviderParamsSchema,
  toAiError,
} from "@mosaic/ai";
import {
  AppError,
  CommonErrors,
  type Database,
  runAsSystem,
  runAsUser,
  type SecretBox,
  toJson,
} from "@mosaic/core";
import { APIError } from "openai";
import type { z } from "zod";
import { redactSecrets } from "../redact.ts";

// stored in the database so pickers read it, the worker refreshes it twice a day

export const MODEL_CACHE_MAX_AGE_MS = 12 * 60 * 60 * 1000;

export interface ModelCacheDeps {
  prisma: Database;
  secrets: SecretBox;
  providers: ProviderRegistry;
  guardedFetch: EndpointGuard["guardedFetch"];
  timeoutMs: number;
}

export interface ModelCache {
  models: z.output<typeof CachedModelsSchema>;
  /** when the list was last received; null: never */
  fetchedAt: Date | null;
  /** why the latest attempt failed; the list above is the one received before it */
  errorCode: string | null;
}

export const cacheOf = (row: {
  models: unknown;
  modelsFetchedAt: Date | null;
  modelsErrorCode: string | null;
}): ModelCache => ({
  models: CachedModelsSchema.parse(row.models ?? []),
  fetchedAt: row.modelsFetchedAt,
  errorCode: row.modelsErrorCode,
});

/** on failure or an unexpected empty list the stored one stays and a typed error is thrown */
export async function refreshModelCache(
  deps: ModelCacheDeps,
  providerId: string,
): Promise<ModelCache> {
  const row = await deps.prisma.aiProvider.findUnique({ where: { id: providerId } });
  if (!row) throw new AppError(CommonErrors.NOT_FOUND);
  let apiKey = "";
  try {
    const adapter = deps.providers.adapterFor(row.kind);
    apiKey = deps.secrets.open(row.apiKeyEnc).plain;
    const connection = connectionOf(deps, adapter, {
      baseUrl: row.baseUrl,
      apiKey,
      options: ProviderOptionsSchema.parse(row.options),
      params: ProviderParamsSchema.parse(row.params),
      privateUrl: row.privateUrl,
    });
    const models = await askModels(adapter, connection, cacheOf(row).models.length);
    const saved = await deps.prisma.aiProvider.update({
      where: { id: providerId },
      data: listReceived(models),
    });
    await renewDetection(deps.prisma, providerId, models);
    return cacheOf(saved);
  } catch (error: unknown) {
    const failure = toAiError(error, (text) => redactSecrets(text, [apiKey]));
    await deps.prisma.aiProvider.update({
      where: { id: providerId },
      data: { modelsCheckedAt: new Date(), modelsErrorCode: failure.code },
    });
    throw failure;
  }
}

export interface ConnectionChange {
  name: string;
  baseUrl: string;
  apiKey: string;
  options: ProviderOptions;
  params: Record<string, string>;
  /** the address allowed to be local or private, null when none is */
  privateUrl: string | null;
}

/** a refused key leaves the connection untouched, an unverifiable one is saved and marked */
export async function replaceConnection(
  deps: ModelCacheDeps,
  providerId: string,
  next: ConnectionChange,
): Promise<void> {
  const row = await deps.prisma.aiProvider.findUnique({ where: { id: providerId } });
  if (!row) throw new AppError(CommonErrors.NOT_FOUND);
  const adapter = deps.providers.adapterFor(row.kind);
  const connection = connectionOf(deps, adapter, next);
  let models: ModelOption[] | null = null;
  let errorCode: string | null = null;
  let paid = false;
  try {
    paid = await balanceAnswers(adapter, connection);
    models = await askModels(adapter, connection, cacheOf(row).models.length);
  } catch (error: unknown) {
    const failure = toAiError(error, (text) => redactSecrets(text, [next.apiKey]));
    // an endpoint that never had a model list cannot be asked for one now either
    const noList = row.modelsFetchedAt === null && failure.code === "AI_MODEL_NOT_FOUND";
    if (!noList) throw failure;
    errorCode = failure.code;
  }
  const proven =
    next.apiKey === "" || paid || (models !== null && (await listIsGuarded(adapter, connection)));
  await deps.prisma.aiProvider.update({
    where: { id: providerId },
    data: {
      keyUnverifiedAt: proven ? null : new Date(),
      name: next.name,
      baseUrl: next.baseUrl,
      apiKeyEnc: deps.secrets.seal(next.apiKey),
      options: next.options,
      params: next.params,
      privateUrl: next.privateUrl,
      ...(models
        ? listReceived(models)
        : { modelsCheckedAt: new Date(), modelsErrorCode: errorCode }),
    },
  });
  if (models) await renewDetection(deps.prisma, providerId, models);
}

const connectionOf = (
  deps: ModelCacheDeps,
  adapter: ProviderAdapter,
  settings: Omit<ConnectionChange, "name">,
): Connection => ({
  baseUrl: settings.baseUrl,
  apiKey: settings.apiKey,
  options: settings.options,
  params: settings.params,
  fetch: connectionFetch(adapter, settings, deps.guardedFetch),
  timeoutMs: deps.timeoutMs,
});

async function askModels(
  adapter: ProviderAdapter,
  connection: Connection,
  known: number,
): Promise<ModelOption[]> {
  const models = await adapter.listModels(connection);
  if (models.length === 0 && known > 0) {
    throw new AppError(AiErrors.AI_PROVIDER_UNAVAILABLE, { detail: "empty model list" });
  }
  return models;
}

/** Money is told to the owner of a key alone, so an answer proves the key. Throws when the key is refused */
async function balanceAnswers(adapter: ProviderAdapter, connection: Connection): Promise<boolean> {
  if (!adapter.balance) return false;
  try {
    await adapter.balance(connection);
    return true;
  } catch (error: unknown) {
    // other refusals say nothing about the key: a balance may need rights an ordinary key lacks
    if (error instanceof APIError && error.status === 401) throw error;
    return false;
  }
}

// a made up key, so that nothing of the owner is in the question
const NO_SUCH_KEY = "mosaic-key-check";
// Google answers a wrong key with 400
const KEY_REFUSALS: ReadonlySet<number> = new Set([400, 401, 403]);

/** Some providers list their models to anyone. A list refused to a made up key proves the one that got it */
async function listIsGuarded(adapter: ProviderAdapter, connection: Connection): Promise<boolean> {
  try {
    await adapter.listModels({ ...connection, apiKey: NO_SUCH_KEY });
    return false;
  } catch (error: unknown) {
    return error instanceof APIError && KEY_REFUSALS.has(Number(error.status));
  }
}

/** For a new connection, after its first list: a refused key is noted on it, one nothing proves is marked */
export async function checkNewKey(deps: ModelCacheDeps, providerId: string): Promise<void> {
  const row = await deps.prisma.aiProvider.findUnique({ where: { id: providerId } });
  if (!row) throw new AppError(CommonErrors.NOT_FOUND);
  const apiKey = deps.secrets.open(row.apiKeyEnc).plain;
  if (apiKey === "" || row.modelsErrorCode === AiErrors.AI_PROVIDER_AUTH) return;
  const adapter = deps.providers.adapterFor(row.kind);
  const connection = connectionOf(deps, adapter, {
    baseUrl: row.baseUrl,
    apiKey,
    options: ProviderOptionsSchema.parse(row.options),
    params: ProviderParamsSchema.parse(row.params),
    privateUrl: row.privateUrl,
  });
  try {
    const proven =
      (await balanceAnswers(adapter, connection)) ||
      (row.modelsErrorCode === null && (await listIsGuarded(adapter, connection)));
    if (proven) return;
    await deps.prisma.aiProvider.update({
      where: { id: providerId },
      data: { keyUnverifiedAt: new Date() },
    });
  } catch (error: unknown) {
    const failure = toAiError(error, (text) => redactSecrets(text, [apiKey]));
    await deps.prisma.aiProvider.update({
      where: { id: providerId },
      data: { modelsErrorCode: failure.code },
    });
  }
}

const listReceived = (models: readonly ModelOption[]) => {
  const now = new Date();
  return {
    models: toJson(models),
    modelsFetchedAt: now,
    modelsCheckedAt: now,
    modelsErrorCode: null,
  };
};

/** What the provider now says about the models in use replaces what was detected when they were chosen */
async function renewDetection(
  prisma: Database,
  providerId: string,
  models: readonly ModelOption[],
): Promise<void> {
  const byId = new Map(models.map((model) => [model.id, model]));
  const [assignments, fallbacks] = await Promise.all([
    prisma.aiAssignment.findMany({ where: { providerId }, select: { id: true, model: true } }),
    prisma.aiFallback.findMany({ where: { providerId }, select: { id: true, model: true } }),
  ]);
  for (const row of assignments) {
    const model = byId.get(row.model);
    if (!model) continue;
    await prisma.aiAssignment.update({
      where: { id: row.id },
      data: { detected: { ...detectedOf(model) } },
    });
  }
  for (const row of fallbacks) {
    const model = byId.get(row.model);
    if (!model) continue;
    await prisma.aiFallback.update({
      where: { id: row.id },
      data: { detected: { ...detectedOf(model) } },
    });
  }
}

/** attempts are claimed in the database first so several workers do not ask the same provider */
export async function refreshStaleModelCaches(
  deps: ModelCacheDeps,
  options: { now?: Date; maxAgeMs?: number; log?: (message: string) => void } = {},
): Promise<{ refreshed: number; failed: number }> {
  const now = options.now ?? new Date();
  const before = new Date(now.getTime() - (options.maxAgeMs ?? MODEL_CACHE_MAX_AGE_MS));
  const stale = { OR: [{ modelsCheckedAt: null }, { modelsCheckedAt: { lt: before } }] };
  const rows = await runAsSystem(() =>
    deps.prisma.aiProvider.findMany({
      where: { ...stale, user: { blockedAt: null } },
      select: { id: true, userId: true },
    }),
  );
  let refreshed = 0;
  let failed = 0;
  for (const row of rows) {
    await runAsUser(row.userId, { type: "system" }, async () => {
      const claimed = await deps.prisma.aiProvider.updateMany({
        where: { id: row.id, ...stale },
        data: { modelsCheckedAt: now },
      });
      if (claimed.count === 0) return;
      try {
        await refreshModelCache(deps, row.id);
        refreshed += 1;
      } catch (error: unknown) {
        failed += 1;
        options.log?.(
          `models of provider ${row.id}: ${error instanceof AppError ? error.code : "failed"}`,
        );
      }
    });
  }
  return { refreshed, failed };
}
