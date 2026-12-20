import {
  type AiRole,
  CapabilityOverridesSchema,
  DetectedModelSchema,
  type ExchangeRates,
  MAX_RATE_AGE_MS,
  ProviderOptionsSchema,
  ProviderParamsSchema,
  type RoleConfig,
  type RoleStore,
  type UsageRecord,
  type UsageSink,
} from "@mosaic/ai";
import {
  type Database,
  hasRight,
  moduleRefusal,
  RequestContext,
  requireRight,
  type SecretBox,
} from "@mosaic/core";
import type { Prisma } from "@mosaic/db";
import {
  chargeIfShared,
  listedModel,
  roleSource,
  type SharedOffer,
  sharedGate,
  sharedOffers,
} from "./shared-ai.ts";

const num = (value: Prisma.Decimal | null): number | null =>
  value === null ? null : Number(value);

type ProviderRow = Awaited<ReturnType<Database["aiProvider"]["findUniqueOrThrow"]>>;

type AssignmentRow = Awaited<ReturnType<Database["aiAssignment"]["findUniqueOrThrow"]>>;

// the ids of kinds a module adds start with its slug, a kind of the core names no installed package
const moduleOfKind = (kind: string): string => kind.split(".")[0] ?? kind;

const NO_PRICES = { inputPerM: null, cachedPerM: null, outputPerM: null };

/** Roles from the database; the provider key is opened here and lives only as long as the run */
export class PrismaRoleStore implements RoleStore {
  constructor(
    private readonly prisma: Database,
    private readonly secrets: SecretBox,
  ) {}

  async getRole(role: AiRole): Promise<RoleConfig | null> {
    const userId = RequestContext.userId();
    if (role === "image") await requireRight(this.prisma, userId, "imageGeneration");
    const source = await roleSource(this.prisma, userId, role);
    if (!source) return null;
    if (source.kind === "shared") return this.sharedConfig(userId, source.offer);
    const { provider, model } = source.assignment;
    await this.admitKind(userId, provider.kind);
    return this.configOf(provider, model, source.assignment);
  }

  /** a kind a module added goes with the module: hidden from the account, it answers nothing */
  private async admitKind(userId: string, kind: string): Promise<void> {
    const refusal = await moduleRefusal(this.prisma, userId, moduleOfKind(kind));
    if (refusal) throw refusal;
  }

  async getFallbacks(role: AiRole): Promise<RoleConfig[]> {
    // spares stand behind the model of one's own; a shared one has none
    const source = await roleSource(this.prisma, RequestContext.userId(), role);
    if (source?.kind !== "own") return [];
    const rows = await this.prisma.aiFallback.findMany({
      where: { role },
      orderBy: { position: "asc" },
      include: { provider: true },
    });
    return rows.map((row) => ({
      ...this.connectionOf(row.provider),
      model: row.model,
      detected: DetectedModelSchema.parse(row.detected),
      overrides: {},
      thinking: null,
      prices: NO_PRICES,
    }));
  }

  /** owner switches and prices of the same model in the role apply too, null if the connection is gone */
  async configFor(
    role: AiRole,
    choice: { providerId: string; model: string; detected?: unknown },
  ): Promise<RoleConfig | null> {
    const known = [await this.getRole(role), ...(await this.getFallbacks(role))].find(
      (config) => config?.providerId === choice.providerId && config.model === choice.model,
    );
    if (known) return known;
    const userId = RequestContext.userId();
    const provider = (await hasRight(this.prisma, userId, "ownAiKeys"))
      ? await this.prisma.aiProvider.findUnique({ where: { id: choice.providerId } })
      : null;
    if (provider) {
      await this.admitKind(userId, provider.kind);
      return {
        ...this.connectionOf(provider),
        model: choice.model,
        detected: DetectedModelSchema.parse(choice.detected),
        overrides: {},
        thinking: null,
        prices: NO_PRICES,
      };
    }
    const offer = (await sharedOffers(this.prisma, userId)).find(
      (item) =>
        item.role === role && item.provider.id === choice.providerId && item.model === choice.model,
    );
    return offer ? this.sharedConfig(userId, offer) : null;
  }

  private configOf(provider: ProviderRow, model: string, assignment: AssignmentRow): RoleConfig {
    return {
      ...this.connectionOf(provider),
      model,
      detected: DetectedModelSchema.parse(assignment.detected),
      overrides: CapabilityOverridesSchema.parse(assignment.overrides),
      thinking: assignment.thinking,
      prices: {
        inputPerM: num(assignment.priceInputPerM),
        cachedPerM: num(assignment.priceCachedPerM),
        outputPerM: num(assignment.priceOutputPerM),
        currency: assignment.priceCurrency === "RUB" ? "RUB" : "USD",
        ...(assignment.pricePerMinute !== null && {
          perSecond: Number(assignment.pricePerMinute) / 60,
        }),
      },
    };
  }

  /** a key of the administrator, with the monthly cap standing in front of every request */
  private sharedConfig(userId: string, offer: SharedOffer): RoleConfig {
    const { provider, model, assignment, role } = offer;
    const base = assignment
      ? this.configOf(provider, model, assignment)
      : {
          ...this.connectionOf(provider),
          model,
          detected: DetectedModelSchema.parse(listedModel(provider, model)),
          overrides: {},
          thinking: null,
          prices: NO_PRICES,
        };
    return {
      ...base,
      gate: sharedGate(this.prisma, { userId, role, providerId: provider.id, model }),
    };
  }

  private connectionOf(provider: ProviderRow) {
    return {
      providerId: provider.id,
      kind: provider.kind,
      baseUrl: provider.baseUrl,
      apiKey: this.secrets.open(provider.apiKeyEnc).plain,
      options: ProviderOptionsSchema.parse(provider.options),
      params: ProviderParamsSchema.parse(provider.params),
      privateUrl: provider.privateUrl,
      limits: {
        requestsPerMinute: provider.requestsPerMinute,
        maxConcurrent: provider.maxConcurrent,
      },
    };
  }
}

/** One row per model call, tied to what the call was for */
export class PrismaUsageSink implements UsageSink {
  constructor(
    private readonly prisma: Database,
    private readonly role: AiRole,
    private readonly source: string,
  ) {}

  async record(entry: UsageRecord): Promise<void> {
    const userId = RequestContext.userId();
    await chargeIfShared(this.prisma, { ...entry, userId, role: this.role });
    await this.prisma.aiUsage.create({
      data: {
        userId,
        providerId: entry.providerId,
        role: this.role,
        model: entry.model,
        promptTokens: entry.promptTokens,
        cachedTokens: entry.cachedTokens,
        completionTokens: entry.completionTokens,
        reasoningTokens: entry.reasoningTokens,
        costUsd: entry.costUsd,
        billed: entry.billed,
        billedUnit: entry.billedUnit,
        costRub: entry.costRub,
        source: this.source,
      },
    });
  }
}

/** rates older than two weeks are ignored, wrong roubles are worse than unknown ones */
export async function loadExchangeRates(prisma: Database): Promise<ExchangeRates> {
  const row = await prisma.exchangeRate.findFirst({
    where: { currency: "RUB" },
    orderBy: { fetchedAt: "desc" },
  });
  const fresh = row !== null && Date.now() - row.fetchedAt.getTime() <= MAX_RATE_AGE_MS;
  const rate = fresh ? Number(row.perUsd) : null;
  return { rubPerUsd: () => rate };
}
