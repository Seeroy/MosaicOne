import {
  AI_ROLES,
  type AiRole,
  CapabilityOverridesSchema,
  type EndpointGuard,
  ProviderOptionsSchema,
  ProviderParamsSchema,
  checkPrivateEndpoint,
  toAiError,
  type Connection,
  connectionFetch,
  detectedOf,
  type ModelOption,
  AiErrors,
  type ProviderRegistry,
} from "@mosaic/ai";
import {
  cacheOf,
  checkNewKey,
  type ModelCache,
  type ModelCacheDeps,
  refreshModelCache,
  replaceConnection,
} from "@mosaic/agent/model-cache";
import { listedModel, roleSource, type SharedOffer } from "@mosaic/agent/shared-ai";
import {
  AppError,
  CommonErrors,
  type Database,
  InjectPrisma,
  moduleRefusal,
  RequestContext,
  requireRight,
  type SecretBox,
} from "@mosaic/core";
import { Inject, Injectable } from "@nestjs/common";
import { z } from "zod";
import { AI_GUARD, AI_RUNTIME_OPTIONS, PROVIDER_REGISTRY, SECRET_BOX } from "./agent.tokens.ts";
import {
  ProviderBodySchema,
  UpdateProviderBodySchema,
  type RoleBody,
  NO_PRICES,
} from "./ai-settings.bodies.ts";
import { invalid, checkedParams, permission } from "./provider-input.ts";
import { mergeOverrides } from "./ai-role.ts";
import { AiSharedService } from "./ai-shared.service.ts";
import type { AiProvider } from "@mosaic/db";

export interface AiRuntimeOptions {
  timeoutMs: number;
}

// a list is asked while the owner waits, so it gets less patience than an answer
const MODEL_LIST_TIMEOUT_MS = 15_000;

/** an offered model in the shape of a role, set up the way the administrator set it up */
const sharedRow = ({ role, model, provider, assignment }: SharedOffer) => ({
  role,
  shared: true,
  providerId: provider.id,
  provider: { name: provider.name, kind: provider.kind },
  model,
  detected: assignment?.detected ?? { ...listedModel(provider, model) },
  overrides: assignment?.overrides ?? {},
  thinking: assignment?.thinking ?? null,
  dailyLimit: assignment?.dailyLimit ?? null,
  priceInputPerM: assignment?.priceInputPerM ?? null,
  priceCachedPerM: assignment?.priceCachedPerM ?? null,
  priceOutputPerM: assignment?.priceOutputPerM ?? null,
  pricePerMinute: assignment?.pricePerMinute ?? null,
  priceCurrency: assignment?.priceCurrency ?? "USD",
  fallbacks: [],
});

@Injectable()
export class AiSettingsService {
  constructor(
    @InjectPrisma() private readonly prisma: Database,
    @Inject(SECRET_BOX) private readonly secrets: SecretBox,
    @Inject(AI_GUARD) private readonly guard: EndpointGuard,
    @Inject(AI_RUNTIME_OPTIONS) private readonly options: AiRuntimeOptions,
    @Inject(PROVIDER_REGISTRY) private readonly registry: ProviderRegistry,
    private readonly shared: AiSharedService,
  ) {}

  /** connections of one's own take a right; those the administrator offers are not touched from here */
  private ownKeys(): Promise<void> {
    return requireRight(this.prisma, RequestContext.userId(), "ownAiKeys");
  }

  kinds() {
    return this.registry
      .kinds()
      .filter(({ source }) => source === "core" || RequestContext.seesModule(source));
  }

  isAvailable(kind: string): boolean {
    return this.registry.has(kind);
  }

  async listProviders() {
    return this.prisma.aiProvider.findMany({ orderBy: { createdAt: "asc" } });
  }

  async createProvider(body: z.output<typeof ProviderBodySchema>) {
    await this.ownKeys();
    const source = this.registry.kinds().find((item) => item.kind === body.kind)?.source;
    if (source !== undefined && source !== "core") {
      const refusal = await moduleRefusal(this.prisma, RequestContext.userId(), source);
      if (refusal) throw refusal;
    }
    const adapter = this.registry.adapterFor(body.kind);
    if (body.apiKey === "" && !adapter.keyOptional) throw invalid("apiKey", "required");
    const params = checkedParams(adapter, body.params);
    const permitted = permission(adapter, body.allowPrivateAddress);
    // fixed addresses are trusted as shipped, typed and local ones go through the SSRF guard
    let baseUrl: string;
    const shipped = adapter.baseUrl !== null && !adapter.guard && !adapter.privateAddress;
    if (shipped && adapter.baseUrl !== null && !(adapter.editableUrl && body.baseUrl)) {
      baseUrl = adapter.baseUrl;
    } else {
      // the address of an isolated module is fixed by its manifest, and checked like a typed one
      const raw = adapter.guard ? adapter.baseUrl : body.baseUrl || adapter.baseUrl;
      if (!raw) throw invalid("baseUrl", "required");
      baseUrl = await this.checkedUrl(raw, permitted);
    }
    const created = await this.prisma.aiProvider.create({
      data: {
        userId: RequestContext.userId(),
        kind: body.kind,
        name: body.name,
        baseUrl,
        apiKeyEnc: this.secrets.seal(body.apiKey),
        options: ProviderOptionsSchema.parse(body.options),
        params,
        privateUrl: permitted ? baseUrl : null,
      },
    });
    RequestContext.auditNote({ resourceName: body.name, details: { privateAddress: permitted } });
    // the first list comes with the connection; one that fails is recorded on it and does not undo the connection
    await this.refreshModels(created.id).catch(() => undefined);
    await checkNewKey(this.listDeps(), created.id);
    return this.prisma.aiProvider.findUniqueOrThrow({ where: { id: created.id } });
  }

  /** Whether nothing has yet shown that the saved key works: an answered call after it was saved does */
  async keyUnverified(row: { id: string; keyUnverifiedAt: Date | null }): Promise<boolean> {
    if (row.keyUnverifiedAt === null) return false;
    const answered = await this.prisma.aiUsage.findFirst({
      where: { providerId: row.id, createdAt: { gt: row.keyUnverifiedAt } },
      select: { id: true },
    });
    return answered === null;
  }

  /** key, address and kind strings are saved only once the provider accepts them */
  async updateProvider(id: string, body: z.output<typeof UpdateProviderBodySchema>) {
    await this.ownKeys();
    const row = await this.prisma.aiProvider.findUnique({ where: { id } });
    if (!row) throw new AppError(CommonErrors.NOT_FOUND);
    const typed = body.baseUrl?.trim() ?? "";
    const baseUrl =
      typed === "" || typed === row.baseUrl
        ? row.baseUrl
        : await this.movedUrl(row.kind, typed, body.allowPrivateAddress === true);
    const moved = baseUrl !== row.baseUrl;
    const held = row.privateUrl === row.baseUrl;
    const asked = moved ? body.allowPrivateAddress === true : (body.allowPrivateAddress ?? held);
    // a connection whose module is gone can still be renamed
    const adapter = this.registry.has(row.kind) ? this.registry.adapterFor(row.kind) : null;
    const permitted = asked && permission(adapter, true);
    const newKey = body.apiKey ?? "";
    const keyless = adapter?.keyOptional === true;
    if (moved && newKey === "" && !keyless) {
      throw new AppError(AiErrors.AI_KEY_REQUIRED_FOR_ADDRESS, {
        errors: [{ path: "apiKey", message: "required with a new address" }],
      });
    }
    const options = ProviderOptionsSchema.parse(body.options ?? row.options);
    const stored = ProviderParamsSchema.parse(row.params);
    const params = adapter && body.params ? checkedParams(adapter, body.params) : stored;
    const reworded = Object.entries(params).some(([key, value]) => stored[key] !== value);
    const privateUrl = permitted ? baseUrl : null;
    if (moved || newKey !== "" || reworded) {
      // a keyless connection that moves leaves its old key behind
      const kept = moved ? "" : this.secrets.open(row.apiKeyEnc).plain;
      await replaceConnection(this.listDeps(), id, {
        name: body.name,
        baseUrl,
        apiKey: newKey === "" ? kept : newKey,
        options,
        params,
        privateUrl,
      });
    } else {
      // taking the permission back must not depend on the provider answering
      await this.prisma.aiProvider.update({
        where: { id },
        data: { name: body.name, options, privateUrl },
      });
      if (permitted && !held) await this.refreshModels(id).catch(() => undefined);
    }
    RequestContext.auditNote({
      resourceName: body.name,
      details: { keyChanged: newKey !== "", addressChanged: moved, privateAddress: permitted },
    });
    return this.prisma.aiProvider.findUniqueOrThrow({ where: { id } });
  }

  private async movedUrl(kind: string, typed: string, permit: boolean): Promise<string> {
    const adapter = this.registry.adapterFor(kind);
    if (adapter.guard || (adapter.baseUrl !== null && !adapter.editableUrl)) {
      throw invalid("baseUrl", "the address of this provider is fixed");
    }
    return this.checkedUrl(typed, permit && permission(adapter, true));
  }

  private async checkedUrl(raw: string, permitted: boolean): Promise<string> {
    const checked = permitted
      ? await checkPrivateEndpoint(raw)
      : await this.guard.checkEndpoint(raw);
    if (!checked.ok) {
      throw new AppError(AiErrors.AI_ENDPOINT_REJECTED, {
        detail: checked.error,
        errors: [{ path: "baseUrl", message: checked.error }],
      });
    }
    return checked.url;
  }

  async setLimits(
    id: string,
    limits: {
      requestsPerMinute?: number | null | undefined;
      maxConcurrent?: number | null | undefined;
    },
  ) {
    await this.ownKeys();
    const found = await this.prisma.aiProvider.findUnique({ where: { id }, select: { id: true } });
    if (!found) throw new AppError(CommonErrors.NOT_FOUND);
    return this.prisma.aiProvider.update({
      where: { id },
      data: {
        ...(limits.requestsPerMinute !== undefined && {
          requestsPerMinute: limits.requestsPerMinute,
        }),
        ...(limits.maxConcurrent !== undefined && { maxConcurrent: limits.maxConcurrent }),
      },
    });
  }

  async deleteProvider(id: string): Promise<void> {
    const found = await this.prisma.aiProvider.findUnique({ where: { id }, select: { id: true } });
    if (!found) throw new AppError(CommonErrors.NOT_FOUND);
    // assignments go with the provider (cascade): a role without a provider would answer nothing
    await this.prisma.aiProvider.delete({ where: { id } });
  }

  /** only a list never received is asked for here, later it changes by a refresh */
  async models(providerId: string): Promise<ModelCache> {
    const offered = await this.shared.models(providerId);
    if (offered) return offered;
    await this.ownKeys();
    const provider = await this.prisma.aiProvider.findUnique({ where: { id: providerId } });
    if (!provider) throw new AppError(CommonErrors.NOT_FOUND);
    return provider.modelsFetchedAt === null ? this.refreshModels(providerId) : cacheOf(provider);
  }

  async refreshModels(providerId: string): Promise<ModelCache> {
    await this.ownKeys();
    return refreshModelCache(this.listDeps(), providerId);
  }

  private listDeps(): ModelCacheDeps {
    return {
      prisma: this.prisma,
      secrets: this.secrets,
      providers: this.registry,
      guardedFetch: this.guard.guardedFetch,
      timeoutMs: Math.min(this.options.timeoutMs, MODEL_LIST_TIMEOUT_MS),
    };
  }

  private connection(provider: AiProvider): Connection {
    return {
      baseUrl: provider.baseUrl,
      apiKey: this.secrets.open(provider.apiKeyEnc).plain,
      options: ProviderOptionsSchema.parse(provider.options),
      params: ProviderParamsSchema.parse(provider.params),
      fetch: connectionFetch(
        this.registry.adapterFor(provider.kind),
        provider,
        this.guard.guardedFetch,
      ),
      timeoutMs: this.options.timeoutMs,
    };
  }

  /** a provider that fails to answer gets a catalog code, not its raw text */
  async balances() {
    const rows = await this.listProviders();
    const asked = rows.flatMap((provider) => {
      if (!this.registry.has(provider.kind)) return [];
      const adapter = this.registry.adapterFor(provider.kind);
      const ask = adapter.balance;
      return ask ? [{ provider, ask }] : [];
    });
    return Promise.all(
      asked.map(async ({ provider, ask }) => {
        const named = { providerId: provider.id, name: provider.name };
        try {
          const balance = await ask(this.connection(provider));
          return { ...named, available: balance.available, lines: balance.lines, errorCode: null };
        } catch (error: unknown) {
          return { ...named, available: null, lines: [], errorCode: toAiError(error).code };
        }
      }),
    );
  }

  private async ownRoles() {
    const [assignments, fallbacks] = await Promise.all([
      this.prisma.aiAssignment.findMany({
        include: { provider: { select: { name: true, kind: true } } },
      }),
      this.prisma.aiFallback.findMany({
        orderBy: { position: "asc" },
        include: { provider: { select: { name: true } } },
      }),
    ]);
    return assignments.map((row) => ({
      ...row,
      shared: false,
      fallbacks: fallbacks.filter((fallback) => fallback.role === row.role),
    }));
  }

  /** what answers each role now: an own model, or one the administrator offers */
  async roles() {
    const own = await this.ownRoles();
    if (RequestContext.current()?.administrator === true) return own;
    const userId = RequestContext.userId();
    const effective = await Promise.all(
      AI_ROLES.map(async (role) => {
        const source = await roleSource(this.prisma, userId, role);
        if (!source) return null;
        if (source.kind === "own") return own.find((row) => row.role === role) ?? null;
        return sharedRow(source.offer);
      }),
    );
    return effective.filter((row) => row !== null);
  }

  /** The capabilities of a model: what the provider says about it, else a guess by its name */
  async describe(providerId: string, model: string) {
    const provider = await this.prisma.aiProvider.findUnique({ where: { id: providerId } });
    if (!provider) throw new AppError(CommonErrors.NOT_FOUND);
    const adapter = this.registry.adapterFor(provider.kind);
    let option: ModelOption = await adapter.guessModel(model);
    try {
      const listed = (await this.models(providerId)).models.find((item) => item.id === model);
      if (listed) option = listed;
    } catch {
      // the list only improves the flags, the guess by name still works without it
    }
    return { provider, detected: detectedOf(option) };
  }

  /** the model of a chat or of a project, own or offered */
  async describeChat(providerId: string, model: string) {
    const offered = await this.shared.chatChoice({ providerId, model });
    return offered ?? this.describe(providerId, model);
  }

  private assertServes(kind: string, role: AiRole, path: string): void {
    if (!this.registry.adapterFor(kind).unservedRoles?.includes(role)) return;
    throw new AppError(CommonErrors.VALIDATION_FAILED, {
      errors: [{ path, message: "this provider cannot serve the role" }],
    });
  }

  async setRole(role: AiRole, body: RoleBody) {
    if (!AI_ROLES.includes(role)) throw new AppError(CommonErrors.NOT_FOUND);
    // picking an offered model changes only which one this account is answered by
    const offered = await this.shared.offered(role, body);
    if (offered) {
      await this.shared.choose(role, body);
      return sharedRow(offered);
    }
    await this.shared.refuseOtherModel(body.providerId);
    await this.ownKeys();
    // detection is refreshed on every save
    const { provider, detected } = await this.describe(body.providerId, body.model);
    this.assertServes(provider.kind, role, "providerId");
    const spares =
      body.fallbacks === undefined
        ? undefined
        : await Promise.all(
            body.fallbacks.map(async (choice, index) => {
              if (choice.providerId === body.providerId && choice.model === body.model) {
                throw new AppError(CommonErrors.VALIDATION_FAILED, {
                  errors: [{ path: `fallbacks.${index}`, message: "the same as the main model" }],
                });
              }
              const described = await this.describe(choice.providerId, choice.model);
              this.assertServes(described.provider.kind, role, `fallbacks.${index}`);
              return { ...choice, detected: described.detected };
            }),
          );

    const userId = RequestContext.userId();
    const existing = await this.prisma.aiAssignment.findFirst({ where: { role } });
    // switches made for one model say nothing about another
    const sameModel = existing?.providerId === provider.id && existing.model === body.model;
    const current = CapabilityOverridesSchema.parse(existing?.overrides);
    if (!sameModel) delete current.contextTokens;
    const overrides = mergeOverrides(current, body.capabilityOverrides);
    // prices typed for one model say nothing about another
    const prices = body.prices ?? (sameModel ? {} : NO_PRICES);
    const data = {
      providerId: provider.id,
      model: body.model,
      detected: { ...detected },
      overrides: Object.fromEntries(
        Object.entries(overrides).filter(([, value]) => value !== undefined),
      ),
      ...(body.thinking !== undefined && { thinking: body.thinking }),
      ...(body.dailyLimit !== undefined && { dailyLimit: body.dailyLimit }),
      ...(prices.inputPerM !== undefined && { priceInputPerM: prices.inputPerM }),
      ...(prices.cachedPerM !== undefined && { priceCachedPerM: prices.cachedPerM }),
      ...(prices.outputPerM !== undefined && { priceOutputPerM: prices.outputPerM }),
      ...(prices.perMinute !== undefined && { pricePerMinute: prices.perMinute }),
      ...(prices.currency !== undefined && { priceCurrency: prices.currency }),
    };
    await this.prisma.$transaction(async (tx) => {
      await tx.aiAssignment.upsert({
        where: { userId_role: { userId, role } },
        create: { userId, role, ...data },
        update: data,
      });
      if (spares === undefined) return;
      await tx.aiFallback.deleteMany({ where: { role } });
      for (const [index, spare] of spares.entries()) {
        await tx.aiFallback.create({
          data: {
            userId,
            role,
            position: index + 1,
            providerId: spare.providerId,
            model: spare.model,
            detected: { ...spare.detected },
          },
        });
      }
    });
    await this.shared.choose(role, null);
    const saved = (await this.ownRoles()).find((row) => row.role === role);
    if (!saved) throw new AppError(CommonErrors.NOT_FOUND);
    return saved;
  }
}
