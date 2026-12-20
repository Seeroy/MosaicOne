import { LIMIT_SCOPES } from "@mosaic/agent";
import { AI_ROLES } from "@mosaic/ai";
import { z } from "zod";

const TargetSchema = z
  .object({
    /** a module: its slug; an automation: `<slug>:<key>`, or `core:brief` */
    key: z.string(),
    title: z.string(),
    /** the module of an automation; null for the core's own and for a module row */
    moduleName: z.string().nullable(),
    rub: z.number(),
    usd: z.number(),
    billed: z.number(),
    calls: z.number().int(),
    tokens: z.number().int(),
    unknown: z.number().int(),
    dailyLimitRub: z.number().nullable(),
    periodLimitRub: z.number().nullable(),
    /** spent today and in the budget period, whatever range the sums above cover */
    todayRub: z.number(),
    periodRub: z.number(),
    exhausted: z.enum(["day", "period"]).nullable(),
    /** `permissions.ai.dailyTokens` of a module and what of it went today; null for an automation */
    dailyTokens: z.number().int().nullable(),
    tokensToday: z.number().int().nullable(),
  })
  .meta({ id: "UsageTarget" });

export type SpendingTarget = z.output<typeof TargetSchema>;

export const TargetsSchema = z
  .object({ modules: z.array(TargetSchema), automations: z.array(TargetSchema) })
  .meta({ id: "UsageTargets" });

const AMOUNT = z.number().min(0).max(1_000_000_000).nullable();

export const SpendingLimitSchema = z
  .object({
    scope: z.enum(LIMIT_SCOPES),
    key: z.string().regex(/^(?:[a-z][a-z0-9-]{1,30}(?::[a-z][a-z0-9.-]{0,79})?|core:brief)$/),
    dailyRub: AMOUNT,
    periodRub: AMOUNT,
  })
  .refine((limit) => (limit.scope === "automation") === limit.key.includes(":"), {
    path: ["key"],
    message: "The key does not fit the scope",
  })
  .meta({ id: "SpendingLimit" });

export const ModuleCallsSchema = z
  .object({
    calls: z.array(
      z.object({
        id: z.uuid(),
        createdAt: z.date(),
        /** the title of the automation the call was made in; null outside one */
        automation: z.string().nullable(),
        role: z.enum(AI_ROLES),
        model: z.string(),
        tokens: z.number().int(),
        rub: z.number(),
        usd: z.number(),
        billed: z.number(),
        /** no source knew the price in roubles */
        unknown: z.boolean(),
      }),
    ),
    /** the range holds more calls than the latest ones listed here */
    older: z.boolean(),
  })
  .meta({ id: "UsageModuleCalls" });
