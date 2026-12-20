import {
  type AiRole,
  AI_ROLES,
  CachedModelsSchema,
  type CallGate,
  type DetectedModel,
  detectedOf,
  rawErrorDetails,
  toAiError,
} from "@mosaic/ai";
import {
  AppError,
  type Database,
  readRights,
  readUserSetting,
  runAsSystem,
  writeUserSetting,
} from "@mosaic/core";
import { z } from "zod";
import { AgentErrors } from "../errors.ts";

// The keys of the administrator offered to other accounts, and the monthly cap they are used under (ADR-0077)

/** held for a call while it runs, so that calls side by side cannot all pass under the cap */
export const SHARED_HOLD_RUB = 10;
export const SHARED_HOLD_TOKENS = 20_000;
// assumed where nobody names a price, high on purpose: the cap must not be walked around by an unpriced model
const ASSUMED_RUB_PER_USD = 150;
const ASSUMED_RUB_PER_1000_TOKENS = 2;
const ASSUMED_RUB_PER_CALL = 1;
const ASSUMED_RUB_PER_PICTURE = 15;
// what a call that names no tokens, such as a picture or a recording, counts against the monthly ones
const ASSUMED_TOKENS_PER_CALL = 1_000;

const CHOICE_KEY = "ai.shared.choice";
const ModelRefSchema = z.object({ providerId: z.string(), model: z.string() });
const ChoiceSchema = z.partialRecord(z.enum(AI_ROLES), ModelRefSchema);

export type ModelRef = z.output<typeof ModelRefSchema>;

type ProviderRow = Awaited<ReturnType<Database["aiProvider"]["findUniqueOrThrow"]>>;
type AssignmentRow = Awaited<ReturnType<Database["aiAssignment"]["findUniqueOrThrow"]>>;

export interface SharedOffer {
  role: AiRole;
  model: string;
  provider: ProviderRow;
  /** how the administrator set this model up for the same role, whose prices and switches apply */
  assignment: AssignmentRow | null;
}

export type RoleSource =
  | { kind: "own"; assignment: AssignmentRow & { provider: ProviderRow } }
  | { kind: "shared"; offer: SharedOffer };

const isRole = (value: string): value is AiRole => AI_ROLES.some((role) => role === value);

/** the models offered to an account that can be offered now: only connections of an administrator */
export async function sharedOffers(prisma: Database, userId: string): Promise<SharedOffer[]> {
  const rights = await readRights(prisma, userId);
  if (rights.administrator || rights.shared.models.length === 0) return [];
  const allowed = rights.shared.models.flatMap((entry) =>
    isRole(entry.role) && (entry.role !== "image" || rights.imageGeneration)
      ? [{ ...entry, role: entry.role }]
      : [],
  );
  const ids = [...new Set(allowed.map((entry) => entry.providerId))];
  const providers = await runAsSystem(() =>
    prisma.aiProvider.findMany({
      where: { id: { in: ids }, user: { role: "administrator" } },
      include: { assignments: true },
    }),
  );
  return allowed.flatMap(({ role, providerId, model }) => {
    const found = providers.find((provider) => provider.id === providerId);
    if (!found) return [];
    const { assignments, ...provider } = found;
    const assignment = assignments.find((row) => row.role === role && row.model === model) ?? null;
    return [{ role, model, provider, assignment }];
  });
}

/** what the stored list of a connection says about a model; undefined when it does not name it */
export function listedModel(
  provider: { models: unknown },
  model: string,
): DetectedModel | undefined {
  const parsed = CachedModelsSchema.safeParse(provider.models);
  const listed = parsed.success ? parsed.data.find((item) => item.id === model) : undefined;
  return listed && detectedOf(listed);
}

const sameModel = (offer: SharedOffer, ref: ModelRef): boolean =>
  offer.provider.id === ref.providerId && offer.model === ref.model;

export const readSharedChoice = (
  prisma: Database,
  userId: string,
): Promise<z.output<typeof ChoiceSchema>> =>
  readUserSetting(prisma, userId, CHOICE_KEY, ChoiceSchema, {});

/** the shared model a person picked for a role; null goes back to their own key, else the first offered */
export async function writeSharedChoice(
  prisma: Database,
  userId: string,
  role: AiRole,
  choice: ModelRef | null,
): Promise<void> {
  const next = { ...(await readSharedChoice(prisma, userId)) };
  if (choice === null) delete next[role];
  else next[role] = { providerId: choice.providerId, model: choice.model };
  await writeUserSetting(prisma, userId, CHOICE_KEY, next);
}

/** which key answers a role of an account: its own where it may have one, else one of the offered */
export async function roleSource(
  prisma: Database,
  userId: string,
  role: AiRole,
): Promise<RoleSource | null> {
  const rights = await readRights(prisma, userId);
  if (role === "image" && !rights.imageGeneration) return null;
  const offers = (await sharedOffers(prisma, userId)).filter((offer) => offer.role === role);
  const choice = (await readSharedChoice(prisma, userId))[role];
  const chosen = choice && offers.find((offer) => sameModel(offer, choice));
  if (chosen) return { kind: "shared", offer: chosen };
  if (rights.ownAiKeys) {
    const assignment = await runAsSystem(() =>
      prisma.aiAssignment.findUnique({
        where: { userId_role: { userId, role } },
        include: { provider: true },
      }),
    );
    if (assignment) return { kind: "own", assignment };
  }
  const [first] = offers;
  return first ? { kind: "shared", offer: first } : null;
}

export const hasRole = async (prisma: Database, userId: string, role: AiRole): Promise<boolean> =>
  (await roleSource(prisma, userId, role)) !== null;

/** the calendar month in UTC: one boundary for everybody, which a change of time zone cannot move */
export const sharedMonthStart = (now: Date): Date =>
  new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1));

export interface SharedSpent {
  rub: number;
  tokens: number;
}

/** what the account used of the keys of the administrator this month, amounts held for running calls too */
export async function sharedSpent(
  prisma: Pick<Database, "aiSharedCharge">,
  userId: string,
  now: Date = new Date(),
): Promise<SharedSpent> {
  const sum = await runAsSystem(() =>
    prisma.aiSharedCharge.aggregate({
      where: { userId, createdAt: { gte: sharedMonthStart(now) } },
      _sum: { rub: true, tokens: true },
    }),
  );
  return { rub: sum._sum.rub?.toNumber() ?? 0, tokens: sum._sum.tokens ?? 0 };
}

export async function sharedSpentRub(
  prisma: Pick<Database, "aiSharedCharge">,
  userId: string,
  now: Date = new Date(),
): Promise<number> {
  return (await sharedSpent(prisma, userId, now)).rub;
}

/** why nothing more may be asked on the shared keys this month */
function capRefusal(
  spent: SharedSpent,
  cap: { monthlyRub: number; monthlyTokens: number },
): AppError | null {
  if (spent.rub >= cap.monthlyRub)
    return new AppError(AgentErrors.AI_SHARED_LIMIT_SPENT, { params: { limit: cap.monthlyRub } });
  if (spent.tokens >= cap.monthlyTokens)
    return new AppError(AgentErrors.AI_SHARED_TOKENS_SPENT, {
      params: { limit: cap.monthlyTokens },
    });
  return null;
}

export async function sharedCapSpent(prisma: Database, userId: string): Promise<boolean> {
  const { shared } = await readRights(prisma, userId);
  return capRefusal(await sharedSpent(prisma, userId), shared) !== null;
}

interface SharedCall {
  userId: string;
  role: AiRole;
  providerId: string;
  model: string;
}

/** the id of the amount held for a call that may go out; throws when it may not */
async function holdShared(prisma: Database, call: SharedCall): Promise<string> {
  const offered = (await sharedOffers(prisma, call.userId)).some(
    (offer) => offer.role === call.role && sameModel(offer, call),
  );
  if (!offered) throw new AppError(AgentErrors.AI_SHARED_MODEL_NOT_ALLOWED);
  const { shared } = await readRights(prisma, call.userId);
  return runAsSystem(() =>
    prisma.$transaction(async (tx) => {
      // one account at a time, across every process
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtextextended(${call.userId}, 77))`;
      const refusal = capRefusal(await sharedSpent(tx, call.userId), shared);
      if (refusal) throw refusal;
      const held = await tx.aiSharedCharge.create({
        data: {
          userId: call.userId,
          providerId: call.providerId,
          rub: SHARED_HOLD_RUB,
          tokens: SHARED_HOLD_TOKENS,
          open: true,
        },
        select: { id: true },
      });
      return held.id;
    }),
  );
}

const timedOut = (error: unknown): boolean =>
  error instanceof Error && /timeout|aborted/i.test(`${error.name} ${rawErrorDetails(error)}`);

/** what a provider says about a key of somebody else stays with the code, its words are left out */
const withoutProviderWords = (error: unknown): AppError => {
  const known = toAiError(error);
  return new AppError(known.code, {
    cause: known.cause,
    ...(known.params && { params: known.params }),
  });
};

export const sharedGate =
  (prisma: Database, call: SharedCall): CallGate =>
  async (signal, request) => {
    const held = await holdShared(prisma, call);
    try {
      // the amount stays held until the row of usage of this call takes its place
      return await request();
    } catch (error: unknown) {
      if (signal?.aborted) throw error;
      // a call that broke off may have been counted by the provider, a refused one was not
      if (!timedOut(error))
        await runAsSystem(() => prisma.aiSharedCharge.deleteMany({ where: { id: held } }));
      throw withoutProviderWords(error);
    }
  };

interface Spending {
  userId: string;
  providerId: string;
  role: AiRole;
  costRub: number | null;
  costUsd: number | null;
  promptTokens: number;
  completionTokens: number;
}

export const sharedTokensOf = (spent: Spending): number =>
  spent.promptTokens + spent.completionTokens || ASSUMED_TOKENS_PER_CALL;

export function sharedCostOf(spent: Spending): number {
  if (spent.costRub !== null) return spent.costRub;
  if (spent.costUsd !== null) return spent.costUsd * ASSUMED_RUB_PER_USD;
  const tokens = spent.promptTokens + spent.completionTokens;
  const guessed = Math.max(ASSUMED_RUB_PER_CALL, (tokens / 1000) * ASSUMED_RUB_PER_1000_TOKENS);
  return spent.role === "image" ? Math.max(ASSUMED_RUB_PER_PICTURE, guessed) : guessed;
}

/** counts a recorded call against the cap, when the connection it used is not the account's own */
export async function chargeIfShared(prisma: Database, spent: Spending): Promise<void> {
  const { userId, providerId } = spent;
  await runAsSystem(async () => {
    const own = await prisma.aiProvider.count({ where: { id: providerId, userId } });
    if (own > 0) return;
    await prisma.$transaction(async (tx) => {
      const held = await tx.aiSharedCharge.findFirst({
        where: { userId, providerId, open: true },
        orderBy: { createdAt: "asc" },
        select: { id: true },
      });
      if (held) await tx.aiSharedCharge.deleteMany({ where: { id: held.id } });
      await tx.aiSharedCharge.create({
        data: { userId, providerId, rub: sharedCostOf(spent), tokens: sharedTokensOf(spent) },
      });
    });
  });
}
