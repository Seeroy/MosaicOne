import { z } from "zod";
import { ThinkingLevelSchema } from "./agent.schemas.ts";

export const ProviderBodySchema = z
  .object({
    /** a provider kind from `GET /ai/provider-kinds`: a core one or one a module contributed */
    kind: z.string().min(1).max(80),
    name: z.string().trim().min(1).max(80),
    /** only for providers whose address the owner types; a fixed one is taken from the adapter */
    baseUrl: z.string().max(300).optional(),
    /** empty only for a kind that works without a key */
    apiKey: z.string().max(500).default(""),
    options: z.record(z.string(), z.boolean()).default({}),
    /** the strings the kind asks for besides the key */
    params: z.record(z.string(), z.string().max(200)).default({}),
    /** lets the connection reach a local or private address, for the kinds that offer it */
    allowPrivateAddress: z.boolean().default(false),
  })
  .meta({ id: "CreateAiProviderBody" });

export const UpdateProviderBodySchema = z
  .object({
    name: z.string().trim().min(1).max(80),
    /** a new key; absent or empty keeps the stored one, which is never returned */
    apiKey: z.string().max(500).optional(),
    /** a new address, only where the kind lets the owner type it; a changed one needs the key again */
    baseUrl: z.string().max(300).optional(),
    /** the whole set of flags; absent keeps the stored ones */
    options: z.record(z.string(), z.boolean()).optional(),
    /** the whole set of strings of the kind; absent keeps the stored ones */
    params: z.record(z.string(), z.string().max(200)).optional(),
    /** whether a local or private address is allowed; absent keeps the permission only while the address stays */
    allowPrivateAddress: z.boolean().optional(),
  })
  .meta({ id: "UpdateAiProviderBody" });

/** null clears the switch (back to detection), a boolean sets it, absent leaves it as it is */
export const RoleBodySchema = z
  .object({
    providerId: z.uuid(),
    model: z.string().trim().min(1).max(200),
    capabilityOverrides: z
      .object({
        vision: z.boolean().nullable().optional(),
        search: z.boolean().nullable().optional(),
        pdf: z.boolean().nullable().optional(),
        audio: z.boolean().nullable().optional(),
        tools: z.boolean().nullable().optional(),
        reasoning: z.boolean().nullable().optional(),
        contextTokens: z.number().int().min(1000).max(10_000_000).nullable().optional(),
      })
      .optional(),
    /** the spare models of the role, the whole list; absent leaves it as it is */
    fallbacks: z
      .array(z.object({ providerId: z.uuid(), model: z.string().trim().min(1).max(200) }))
      .max(2)
      .optional(),
    thinking: ThinkingLevelSchema.nullable().optional(),
    /** pictures per day for the `image` role; null goes back to the default */
    dailyLimit: z.number().int().min(1).max(1000).nullable().optional(),
    /** the owner's own prices, per million tokens and per minute of recognition; null clears one */
    prices: z
      .object({
        inputPerM: z.number().nonnegative().nullable().optional(),
        cachedPerM: z.number().nonnegative().nullable().optional(),
        outputPerM: z.number().nonnegative().nullable().optional(),
        perMinute: z.number().nonnegative().nullable().optional(),
        currency: z.enum(["USD", "RUB"]).optional(),
      })
      .optional(),
  })
  .meta({ id: "SetAiRoleBody" });

export type RoleBody = z.output<typeof RoleBodySchema>;

export const NO_PRICES = {
  inputPerM: null,
  cachedPerM: null,
  outputPerM: null,
  perMinute: null,
  currency: "USD",
} as const satisfies RoleBody["prices"];
