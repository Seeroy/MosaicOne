import { HttpStatus } from "@nestjs/common";
import { z } from "zod";
import { runAsSystem } from "../context/request-context.ts";
import type { Database } from "../db/user-scope.ts";
import { AppError } from "../errors/app-error.ts";
import { defineErrorCodes, type ErrorCode } from "../errors/error-catalog.ts";
import { type AccountLimits, AccountLimitsSchema, DEFAULT_LIMITS } from "./limits.ts";

// what an account may do is the administrator's to say, and it is read anew on every check (ADR-0077)

export const RightsErrors = defineErrorCodes({
  MODULE_NOT_ALLOWED: {
    status: HttpStatus.FORBIDDEN,
    title: "This module is not given to your account",
  },
  MODULE_SWITCHED_OFF: {
    status: HttpStatus.FORBIDDEN,
    title: "You switched this module off",
  },
  AI_OWN_KEYS_NOT_ALLOWED: {
    status: HttpStatus.FORBIDDEN,
    title: "Your account may not use AI keys of its own",
  },
  REMOTE_MCP_NOT_ALLOWED: {
    status: HttpStatus.FORBIDDEN,
    title: "Your account may not connect MCP servers",
  },
  HTML_WIDGETS_NOT_ALLOWED: {
    status: HttpStatus.FORBIDDEN,
    title: "Your account may not use HTML widgets",
  },
  API_TOKENS_NOT_ALLOWED: {
    status: HttpStatus.FORBIDDEN,
    title: "Your account may not use API tokens",
  },
  WEB_SEARCH_NOT_ALLOWED: {
    status: HttpStatus.FORBIDDEN,
    title: "Your account may not search the web",
  },
  IMAGE_GENERATION_NOT_ALLOWED: {
    status: HttpStatus.FORBIDDEN,
    title: "Your account may not generate images",
  },
  SHARING_NOT_ALLOWED: {
    status: HttpStatus.FORBIDDEN,
    title: "Your account may not share with others",
  },
});

export const RIGHT_SWITCHES = [
  "ownAiKeys",
  "remoteMcp",
  "htmlWidgets",
  "apiTokens",
  "webSearch",
  "imageGeneration",
  "sharing",
] as const;
export type RightSwitch = (typeof RIGHT_SWITCHES)[number];

const REFUSALS: Readonly<Record<RightSwitch, ErrorCode>> = {
  ownAiKeys: RightsErrors.AI_OWN_KEYS_NOT_ALLOWED,
  remoteMcp: RightsErrors.REMOTE_MCP_NOT_ALLOWED,
  htmlWidgets: RightsErrors.HTML_WIDGETS_NOT_ALLOWED,
  apiTokens: RightsErrors.API_TOKENS_NOT_ALLOWED,
  webSearch: RightsErrors.WEB_SEARCH_NOT_ALLOWED,
  imageGeneration: RightsErrors.IMAGE_GENERATION_NOT_ALLOWED,
  sharing: RightsErrors.SHARING_NOT_ALLOWED,
};

/** the monthly cap on the keys of the administrator a new account starts with, in roubles */
export const DEFAULT_SHARED_CAP_RUB = 100;
export const MAX_SHARED_CAP_RUB = 100_000;
/** tokens a month on the keys of the administrator, which also holds where a price is unknown */
export const DEFAULT_SHARED_CAP_TOKENS = 2_000_000;
export const MAX_SHARED_CAP_TOKENS = 1_000_000_000;

export const ModulePolicySchema = z
  .discriminatedUnion("mode", [
    /** the modules that came with the hub */
    z.object({ mode: z.literal("builtin") }),
    /** every installed package, those installed later too */
    z.object({ mode: z.literal("all") }),
    z.object({
      mode: z.literal("chosen"),
      slugs: z.array(z.string().regex(/^[a-z][a-z0-9-]*$/)).max(200),
    }),
  ])
  .meta({ id: "ModulePolicy" });
export type ModulePolicy = z.output<typeof ModulePolicySchema>;

export const SharedModelSchema = z
  .object({
    role: z.string().min(1).max(20),
    providerId: z.uuid(),
    model: z.string().trim().min(1).max(200),
  })
  .meta({ id: "SharedModel" });
export type SharedModel = z.output<typeof SharedModelSchema>;

export const AccountRightsSchema = z
  .object({
    modules: ModulePolicySchema,
    ownAiKeys: z.boolean(),
    remoteMcp: z.boolean(),
    htmlWidgets: z.boolean(),
    apiTokens: z.boolean(),
    webSearch: z.boolean(),
    imageGeneration: z.boolean(),
    /** giving others access to one's own things; receiving needs no right */
    sharing: z.boolean(),
    /** the keys of the administrator; there is no way to offer them without a monthly cap */
    shared: z.object({
      monthlyRub: z.number().positive().max(MAX_SHARED_CAP_RUB),
      monthlyTokens: z.number().int().positive().max(MAX_SHARED_CAP_TOKENS),
      /** the first of a role is the one used until the person picks another */
      models: z.array(SharedModelSchema).max(100),
    }),
    limits: AccountLimitsSchema,
  })
  .meta({ id: "AccountRights" });
export type AccountRights = z.output<typeof AccountRightsSchema>;

/** what an account without a stored answer may do: the least there is, and sharing its own (ADR-0079) */
export const DEFAULT_RIGHTS: AccountRights = {
  modules: { mode: "builtin" },
  ownAiKeys: false,
  remoteMcp: false,
  htmlWidgets: false,
  apiTokens: false,
  webSearch: false,
  imageGeneration: false,
  sharing: true,
  shared: {
    monthlyRub: DEFAULT_SHARED_CAP_RUB,
    monthlyTokens: DEFAULT_SHARED_CAP_TOKENS,
    models: [],
  },
  limits: DEFAULT_LIMITS,
};

const ADMINISTRATOR_RIGHTS: AccountRights = {
  ...DEFAULT_RIGHTS,
  modules: { mode: "all" },
  ownAiKeys: true,
  remoteMcp: true,
  htmlWidgets: true,
  apiTokens: true,
  webSearch: true,
  imageGeneration: true,
  sharing: true,
};

export type EffectiveRights = AccountRights & { administrator: boolean };

const StoredShape = z.looseObject({
  sharing: z.boolean().optional(),
  shared: z.looseObject({}),
  limits: z.looseObject({}).optional(),
});

/** a limit the stored answer does not name yet is the one a new account starts with */
function completed(stored: unknown): unknown {
  const shape = StoredShape.safeParse(stored);
  if (!shape.success) return stored;
  return {
    sharing: true,
    ...shape.data,
    shared: { monthlyTokens: DEFAULT_SHARED_CAP_TOKENS, ...shape.data.shared },
    limits: { ...DEFAULT_LIMITS, ...shape.data.limits },
  };
}

/** stored rights that no longer read are worth nothing, not everything */
export function parseRights(stored: unknown): AccountRights {
  if (stored === undefined || stored === null) return DEFAULT_RIGHTS;
  const parsed = AccountRightsSchema.safeParse(completed(stored));
  return parsed.success ? parsed.data : { ...DEFAULT_RIGHTS, sharing: false };
}

/** asked of the database each time, so a right taken away holds at once in every process */
export function readRights(prisma: Database, userId: string): Promise<EffectiveRights> {
  return runAsSystem(async () => {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { role: true, rights: { select: { rights: true } } },
    });
    return user?.role === "administrator"
      ? { ...ADMINISTRATOR_RIGHTS, administrator: true }
      : { ...parseRights(user?.rights?.rights), administrator: false };
  });
}

/** the ceilings that hold for an account; null for the administrator, who has none */
export async function readLimits(prisma: Database, userId: string): Promise<AccountLimits | null> {
  const rights = await readRights(prisma, userId);
  return rights.administrator ? null : rights.limits;
}

export async function hasRight(
  prisma: Database,
  userId: string,
  right: RightSwitch,
): Promise<boolean> {
  return (await readRights(prisma, userId))[right];
}

export const rightRefusal = (right: RightSwitch): AppError => new AppError(REFUSALS[right]);

export async function requireRight(
  prisma: Database,
  userId: string,
  right: RightSwitch,
): Promise<void> {
  if (!(await hasRight(prisma, userId, right))) throw rightRefusal(right);
}
