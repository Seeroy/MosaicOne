import {
  AiErrors,
  buildChain,
  chainConfigs,
  createChainGateway,
  type ModelGateway,
  type RoleChain,
  UsageMeter,
  type UsageSink,
} from "@mosaic/ai";
import { AppError } from "@mosaic/core";
import { modelChoiceOf } from "../model-choice.ts";
import type { EventSink } from "../ports.ts";
import { redactSecrets } from "../redact.ts";
import { createRedisReservations } from "../redis/reservations.ts";
import { readAiDisabled } from "./ai-state.ts";
import { loadExchangeRates, PrismaRoleStore, PrismaUsageSink } from "./ai-stores.ts";
import type { ExecutorDeps, UnattendedOptions } from "./executor.ts";
import type { MediaRunContext } from "./media.ts";
import { type GoneModels, type ModelDeps, optionalGateway, trackGoneModels } from "./models.ts";
import { chatChain } from "./run-chain.ts";
import type { ProjectRecord, RunRecord } from "./run-record.ts";
import type { PrismaRuns } from "./run-store.ts";
import type { SpendingCap } from "./spending-cap.ts";
import { hasRole } from "./shared-ai.ts";

export interface RunModelsInput {
  run: RunRecord;
  project: ProjectRecord | null;
  unattended: UnattendedOptions | undefined;
  runs: PrismaRuns;
  sink: EventSink;
  cap: SpendingCap;
  /** filled with the keys the run opens, so that errors and outputs can hide them */
  secrets: string[];
}

export interface RunModels {
  gateway: ModelGateway;
  chain: RoleChain;
  gone: GoneModels;
  meter: UsageMeter;
  media: MediaRunContext;
}

export interface FastModel {
  gateway: ModelGateway;
  chain: RoleChain;
  meter: UsageMeter;
}

type MeteredRole = "chat" | "fast" | "vision" | "image";

const usageSinks =
  (deps: ExecutorDeps, { run, unattended, cap }: RunModelsInput) =>
  (role: MeteredRole): UsageSink =>
    cap.wrap(new PrismaUsageSink(deps.prisma, role, unattended?.usageSource ?? `run:${run.id}`));

/** The model of the answer with its spares, its meter and what the media tools need */
export async function openRunModels(
  deps: ExecutorDeps,
  input: RunModelsInput,
): Promise<RunModels & { fast(): Promise<FastModel | null> }> {
  const { prisma, redis, runtime } = deps;
  const { run, project, unattended, runs, sink, secrets } = input;
  const { conversation } = run;
  if (await readAiDisabled(prisma, run.userId)) throw new AppError(AiErrors.AI_DISABLED);
  const roles = new PrismaRoleStore(prisma, deps.secrets);
  const override =
    run.providerId && run.model ? { providerId: run.providerId, model: run.model } : null;
  // the model of a project covers its chats and the tasks started in them, a job keeps the role
  const inherited = project && (!unattended || unattended.task) ? modelChoiceOf(project) : null;
  const own = modelChoiceOf(conversation) ?? inherited;
  // a job may ask for the cheaper role; without an assignment it is answered by the chat one
  const wanted = unattended?.role ?? "chat";
  const roleKey =
    wanted !== "chat" && (await hasRole(prisma, run.userId, wanted)) ? wanted : "chat";
  const chain =
    roleKey === "chat"
      ? await chatChain(roles, runtime, {
          model: override ?? own,
          thinking: conversation.thinking,
        })
      : await buildChain(await chainConfigs(roles, roleKey), runtime);
  secrets.push(...chain.map((role) => role.connection.apiKey));
  const redact = (text: string): string => redactSecrets(text, secrets);
  // only the role's own model is moved to a spare when it is gone: a chat's choice is the owner's
  const gone = trackGoneModels(prisma, roleKey);
  const gateway = createChainGateway(chain, redact, async ({ failed, next, error }) => {
    gone.note({ failed, next, error });
    const fallback = { from: failed.model, to: next.model, code: error.code };
    await runs.saveFallback(run.id, fallback);
    await sink.publish(run.id, { type: "model.fallback", ...fallback });
  });
  const rates = await loadExchangeRates(prisma);
  const sinkOf = usageSinks(deps, input);
  const meter = new UsageMeter(sinkOf(roleKey), rates);
  const modelDeps: ModelDeps = { prisma, roles, runtime };
  const media: MediaRunContext = {
    ...modelDeps,
    meterOf: (role) => meter.forSink(sinkOf(role)),
    reservations: createRedisReservations(redis),
    runId: run.id,
    conversationId: run.conversationId,
    timeZone: run.user.timezone,
  };
  return {
    gateway,
    chain,
    gone,
    meter,
    media,
    async fast() {
      const fast = await optionalGateway(modelDeps, "fast");
      if (!fast) return null;
      secrets.push(...fast.chain.map((role) => role.connection.apiKey));
      return { ...fast, meter: meter.forSink(sinkOf("fast")) };
    },
  };
}
