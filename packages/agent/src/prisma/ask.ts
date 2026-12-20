import {
  AiErrors,
  type AiRole,
  type AiRuntime,
  buildChain,
  chainConfigs,
  createChainGateway,
  rawErrorDetails,
  toAiError,
  UsageMeter,
} from "@mosaic/ai";
import { type ArtifactService, MemoryFolder } from "@mosaic/artifacts";
import {
  AppError,
  type Database,
  loadModuleScope,
  runAsSystem,
  runAsUser,
  type SecretBox,
} from "@mosaic/core";
import type { AskOutcome } from "../ask/contract.ts";
import type { AskModules } from "../ask/module-lookups.ts";
import { coreAskReaders } from "../ask/readers.ts";
import { runAsk } from "../ask/run.ts";
import { hiddenOrigins } from "../ask/sections.ts";
import type { AskReader } from "../ask/tools.ts";
import { exhaustedLimit } from "../budget.ts";
import { redactSecrets } from "../redact.ts";
import type { HubSearch } from "../search/hub-search.ts";
import { readAiDisabled } from "./ai-state.ts";
import { PrismaArtifacts } from "./artifacts.ts";
import { trackGoneModels } from "./models.ts";
import { loadExchangeRates, PrismaRoleStore, PrismaUsageSink } from "./ai-stores.ts";
import { hasRole, roleSource, sharedCapSpent } from "./shared-ai.ts";

// The side of a question to the search that needs the database (ADR-0050)

/** The role of the search, then the cheap one it stands in for by default, then the main one */
const ASK_ROLES = ["search", "fast", "chat"] as const satisfies readonly AiRole[];

export async function askRoleOf(prisma: Database, userId: string): Promise<AiRole | null> {
  for (const role of ASK_ROLES) if (await hasRole(prisma, userId, role)) return role;
  return null;
}

export type AskUnavailableReason =
  | "disabled"
  | "not_configured"
  | "limit_day"
  | "limit_period"
  | "limit_shared";

/** Why a question would not be answered right now; a spent limit still lets the owner confirm */
export async function askUnavailableReason(
  prisma: Database,
  userId: string,
  timeZone: string,
): Promise<AskUnavailableReason | null> {
  if (await readAiDisabled(prisma, userId)) return "disabled";
  const role = await askRoleOf(prisma, userId);
  if (role === null) return "not_configured";
  const source = await roleSource(prisma, userId, role);
  if (source?.kind === "shared" && (await sharedCapSpent(prisma, userId))) return "limit_shared";
  const exhausted = await exhaustedLimit(prisma, userId, timeZone);
  if (exhausted === null) return null;
  return exhausted === "day" ? "limit_day" : "limit_period";
}

export async function readHiddenSections(prisma: Database, userId: string): Promise<string[]> {
  const row = await runAsSystem(() => prisma.searchSetting.findUnique({ where: { userId } }));
  return row?.hidden ?? [];
}

export async function writeHiddenSections(
  prisma: Database,
  userId: string,
  hidden: readonly string[],
): Promise<void> {
  const data = { hidden: [...new Set(hidden)].toSorted() };
  await runAsSystem(() =>
    prisma.searchSetting.upsert({ where: { userId }, create: { userId, ...data }, update: data }),
  );
}

export interface AskExecutorDeps {
  prisma: Database;
  secrets: SecretBox;
  runtime: AiRuntime;
  hub: HubSearch;
  artifacts: ArtifactService;
  modules: AskModules;
  /** reading tools of other packages of the core, such as the calendar */
  readers(hidden: ReadonlySet<string>): readonly AskReader[];
}

export type AskExecutor = (
  question: { id: string; userId: string; question: string },
  signal: AbortSignal,
) => Promise<AskOutcome>;

/** Answers one queued question; every failure comes back as a code of the catalog, never as an exception */
export function createAskExecutor(deps: AskExecutorDeps): AskExecutor {
  const { prisma } = deps;
  return ({ id, userId, question }, signal) =>
    runAsUser(userId, { type: "user", id: userId }, async (): Promise<AskOutcome> => {
      let secrets: string[] = [];
      const redact = (text: string): string => redactSecrets(text, secrets);
      try {
        await loadModuleScope(prisma);
        if (await readAiDisabled(prisma, userId)) throw new AppError(AiErrors.AI_DISABLED);
        const role = await askRoleOf(prisma, userId);
        if (role === null) {
          throw new AppError(AiErrors.AI_NOT_CONFIGURED, { params: { role: "search" } });
        }
        const roles = new PrismaRoleStore(prisma, deps.secrets);
        const chain = buildChain(await chainConfigs(roles, role), deps.runtime);
        secrets = chain.map((client) => client.connection.apiKey);
        const gone = trackGoneModels(prisma, role);
        const gateway = createChainGateway(chain, redact, (failover) => gone.note(failover));
        const meter = new UsageMeter(
          new PrismaUsageSink(prisma, role, `search:${id}`),
          await loadExchangeRates(prisma),
        );
        const owner = await prisma.user.findUniqueOrThrow({ where: { id: userId } });
        const hidden = new Set(await readHiddenSections(prisma, userId));
        const library = new PrismaArtifacts(deps.artifacts, {
          runId: id,
          without: hiddenOrigins(hidden),
        });
        const answer = await runAsk({
          id,
          gateway,
          meter,
          hub: deps.hub,
          readers: [...coreAskReaders(new MemoryFolder(prisma), library), ...deps.readers(hidden)],
          modules: deps.modules,
          hidden,
          context: { userId, locale: owner.language, timeZone: owner.timezone },
          question,
          signal,
          secrets,
        });
        await gone.settle(gateway.role);
        return { status: "done", answer: { ...answer, costRub: meter.totals.costRub } };
      } catch (error: unknown) {
        const app = error instanceof AppError ? error : toAiError(error, redact);
        return {
          status: "failed",
          error: {
            code: app.code,
            ...(app.params && { params: app.params }),
            detail: redact(app.detail ?? rawErrorDetails(error)),
          },
        };
      }
    });
}
