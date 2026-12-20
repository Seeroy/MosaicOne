import { AI_ROLES } from "@mosaic/ai";
import { z } from "zod";
import { ModelChoiceSchema } from "./conversation.schemas.ts";
import { ThinkingLevelSchema } from "./agent.schemas.ts";

export const AiStatusSchema = z
  .object({
    /** the main switch (docs/spec.md 6.12) */
    enabled: z.boolean(),
    /** why a message would get no answer right now; null when it would */
    reason: z
      .enum(["disabled", "not_configured", "limit_day", "limit_period", "limit_shared"])
      .nullable(),
  })
  .meta({ id: "AiStatus" });

export const AiSwitchBodySchema = z.object({ enabled: z.boolean() }).meta({ id: "AiSwitchBody" });

export const ProviderLimitsBodySchema = z
  .object({
    /** null goes back to the limit of the provider kind */
    requestsPerMinute: z.number().int().min(1).max(10_000).nullable().optional(),
    maxConcurrent: z.number().int().min(1).max(100).nullable().optional(),
  })
  .meta({ id: "AiProviderLimitsBody" });

export const AiProviderViewSchema = z
  .object({
    id: z.uuid(),
    kind: z.string(),
    name: z.string(),
    /** false when the module that adds this kind is switched off: the connection stays, it just cannot answer */
    available: z.boolean(),
    baseUrl: z.string(),
    options: z.record(z.string(), z.boolean()),
    /** the strings the kind asks for besides the key */
    params: z.record(z.string(), z.string()),
    /** a connection of the administrator offered to this account: only its name and offered models show */
    shared: z.boolean(),
    /** the owner let this connection reach its local or private address */
    privateAddress: z.boolean(),
    /** the owner's own limits; null: those of the provider kind */
    requestsPerMinute: z.number().int().nullable(),
    maxConcurrent: z.number().int().nullable(),
    /** the stored model list: how many, since when, and why the latest refresh failed */
    modelCount: z.number().int(),
    modelsFetchedAt: z.date().nullable(),
    modelsErrorCode: z.string().nullable(),
    /** nothing has shown yet that the key works: the model list is open to anyone and there is no balance */
    keyUnverified: z.boolean(),
    createdAt: z.date(),
  })
  .meta({ id: "AiProvider" });

export const AiBalanceListSchema = z
  .object({
    balances: z.array(
      z.object({
        providerId: z.uuid(),
        name: z.string(),
        /** null when the provider could not be asked */
        available: z.boolean().nullable(),
        lines: z.array(z.string()),
        errorCode: z.string().nullable(),
      }),
    ),
  })
  .meta({ id: "AiBalanceList" });

export const AiProviderListSchema = z
  .object({ providers: z.array(AiProviderViewSchema) })
  .meta({ id: "AiProviderList" });

const CapabilitiesSchema = z.object({
  vision: z.boolean(),
  search: z.boolean(),
  pdf: z.boolean(),
  audio: z.boolean(),
});

const TraitsSchema = z.object({
  /** null: nobody says */
  tools: z.boolean().nullable(),
  reasoning: z.boolean().nullable(),
  /** the context window in tokens */
  contextTokens: z.number().int().nullable(),
});

const ModelOptionSchema = CapabilitiesSchema.extend({
  ...TraitsSchema.shape,
  id: z.string(),
  stt: z.boolean(),
  /** the roles the model looks made for, which a picker lists first */
  fits: z.array(z.enum(AI_ROLES)),
}).meta({ id: "AiModelOption" });

export const ModelListSchema = z
  .object({
    models: z.array(ModelOptionSchema),
    /** when the provider last sent the list; null: never */
    fetchedAt: z.date().nullable(),
    /** why the latest refresh failed; the list is the one received before it */
    errorCode: z.string().nullable(),
  })
  .meta({ id: "AiModelList" });

export const AiRoleViewSchema = z
  .object({
    role: z.enum(["chat", "fast", "search", "vision", "voice", "image", "tts"]),
    providerId: z.uuid(),
    providerName: z.string(),
    /** answered by a key of the administrator, under the monthly cap */
    shared: z.boolean(),
    model: z.string(),
    /** provider data or a guess by name */
    detected: CapabilitiesSchema.extend(TraitsSchema.shape),
    /** the owner's own switches; null follows detection */
    overrides: z.object({
      vision: z.boolean().nullable(),
      search: z.boolean().nullable(),
      pdf: z.boolean().nullable(),
      audio: z.boolean().nullable(),
      tools: z.boolean().nullable(),
      reasoning: z.boolean().nullable(),
      contextTokens: z.number().int().nullable(),
    }),
    /** what the agent acts on: an override where set, detection elsewhere */
    effective: CapabilitiesSchema.extend({
      tools: z.boolean(),
      reasoning: z.boolean().nullable(),
      contextTokens: z.number().int().nullable(),
    }),
    /** spare models, asked in order when the one before fails */
    fallbacks: z.array(ModelChoiceSchema.extend({ providerName: z.string() })),
    thinking: ThinkingLevelSchema.nullable(),
    /** pictures per day, only for the `image` role; null: the default of the hub */
    dailyLimit: z.number().int().positive().nullable(),
    /** the owner's own prices, used where neither the provider nor a catalogue of the core names a cost */
    prices: z.object({
      inputPerM: z.number().nullable(),
      cachedPerM: z.number().nullable(),
      outputPerM: z.number().nullable(),
      perMinute: z.number().nullable(),
      currency: z.enum(["USD", "RUB"]),
    }),
    /** what the provider's list or the kind itself says the model costs, used while the owner typed nothing */
    listedPrices: z
      .object({
        inputPerM: z.number().nullable(),
        outputPerM: z.number().nullable(),
        perMinute: z.number().nullable(),
        currency: z.enum(["USD", "RUB"]),
        /** the day the core's own knowledge behind these prices was read; null: all of it is the provider's */
        asOf: z.string().nullable(),
      })
      .nullable(),
  })
  .meta({ id: "AiRole" });

export const AiRoleListSchema = z
  .object({ roles: z.array(AiRoleViewSchema) })
  .meta({ id: "AiRoleList" });

const ProviderKindSchema = z
  .object({
    kind: z.string(),
    label: z.string(),
    baseUrl: z.string().nullable(),
    /** the owner may type another address */
    editableUrl: z.boolean(),
    keysUrl: z.string().nullable(),
    options: z.array(z.object({ key: z.string(), label: z.string(), hint: z.string() })),
    /** strings the connection needs besides the key, all required */
    params: z.array(z.object({ key: z.string(), label: z.string(), hint: z.string() })),
    /** where the kind stands in the picker */
    group: z.enum(["russia", "abroad", "local", "custom", "other"]),
    /** connects without a key */
    keyOptional: z.boolean(),
    /** a connection may be let reach a local or private address */
    privateAddress: z.boolean(),
    /** `core` or the slug of the module that contributed it */
    source: z.string(),
    /** the reasoning levels the owner may pick; empty: the provider has no such setting */
    thinkingLevels: z.array(ThinkingLevelSchema),
    /** roles the kind has no endpoint for; it is not offered for them and they refuse it */
    unservedRoles: z.array(z.enum(AI_ROLES)),
  })
  .meta({ id: "AiProviderKind" });

export const ProviderKindListSchema = z
  .object({ kinds: z.array(ProviderKindSchema) })
  .meta({ id: "AiProviderKindList" });

export const AiSharedSchema = z
  .object({
    /** the cap of the calendar month in roubles; null for the administrator, who pays the keys */
    monthlyRub: z.number().nullable(),
    spentRub: z.number(),
    offers: z.array(
      z.object({
        role: z.enum(["chat", "fast", "search", "vision", "voice", "image", "tts"]),
        providerId: z.uuid(),
        providerName: z.string(),
        model: z.string(),
      }),
    ),
  })
  .meta({ id: "AiShared" });
