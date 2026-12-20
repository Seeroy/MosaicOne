import { toLocale } from "@mosaic/i18n";
import { AiErrors, type AiRuntime, toAiError, UsageMeter } from "@mosaic/ai";
import {
  AppError,
  type Database,
  loadModuleScope,
  redact,
  runAsUser,
  type SecretBox,
  toJson,
} from "@mosaic/core";
import { utcToLocal } from "@mosaic/scheduler";
import { z } from "zod";
import { AgentErrors } from "../errors.ts";
import { aiUnavailableReason, type AiUnavailableReason } from "../prisma/ai-state.ts";
import { optionalGateway } from "../prisma/models.ts";
import { loadExchangeRates, PrismaRoleStore, PrismaUsageSink } from "../prisma/ai-stores.ts";
import { AskErrors } from "./errors.ts";
import { readSorted, SORTING_PROMPT, sortingRequest } from "./sorting.ts";
import { notifyAsk, readAskSettings, settleNotification } from "./store.ts";
import { askTexts } from "./texts.ts";
import {
  ASK_USAGE_SOURCE,
  type AskModules,
  type AskPayload,
  AskPayloadSchema,
  type AskSettings,
  type CardItem,
  type IntakeInfo,
} from "./types.ts";

// A free answer of the owner becomes one card of what will be written; nothing is written here (ADR-0052)

export const ASKS_QUEUE_NAME = "mosaic-asks";

export const SortJobSchema = z.object({
  userId: z.uuid(),
  askId: z.uuid(),
  text: z.string().min(1).max(8000),
});
export type SortJob = z.output<typeof SortJobSchema>;

const TIMEOUT_MS = 60_000;
const LIFETIME_MS = 24 * 60 * 60 * 1000;

export interface SortDeps {
  prisma: Database;
  secrets: SecretBox;
  runtime: AiRuntime;
  modules: AskModules;
}

const UNAVAILABLE = {
  disabled: AiErrors.AI_DISABLED,
  not_configured: AiErrors.AI_NOT_CONFIGURED,
  limit_day: AgentErrors.AI_BUDGET_SPENT,
  limit_period: AgentErrors.AI_BUDGET_SPENT,
  limit_shared: AgentErrors.AI_SHARED_LIMIT_SPENT,
} as const satisfies Record<AiUnavailableReason, unknown>;

/** What an answer to a question may be written into */
export function intakesFor(
  modules: AskModules,
  settings: AskSettings,
  payload: AskPayload,
): IntakeInfo[] {
  const found =
    payload.kind === "follow_up"
      ? [modules.intakeTarget(payload.source, payload.offer)]
      : payload.kind === "evening"
        ? modules
            .contributions()
            .flatMap(({ slug, asks }) =>
              asks.intakes.map((intake) => modules.intakeTarget(slug, intake.id)),
            )
        : [];
  return found.filter(
    (target): target is IntakeInfo =>
      target !== null && !settings.mutedModules.includes(target.slug),
  );
}

async function ask(
  deps: SortDeps,
  job: SortJob,
  intakes: readonly IntakeInfo[],
  context: { timeZone: string; questions: string[]; previous: CardItem[] },
): Promise<CardItem[]> {
  const reason = await aiUnavailableReason(deps.prisma, job.userId, context.timeZone);
  if (reason !== null) throw new AppError(UNAVAILABLE[reason]);
  const roles = new PrismaRoleStore(deps.prisma, deps.secrets);
  const models = { prisma: deps.prisma, roles, runtime: deps.runtime };
  const fast = await optionalGateway(models, "fast");
  const role = fast ? "fast" : "chat";
  const chosen = fast ?? (await optionalGateway(models, "chat"));
  if (!chosen) throw new AppError(AiErrors.AI_NOT_CONFIGURED);
  const meter = new UsageMeter(
    new PrismaUsageSink(deps.prisma, role, ASK_USAGE_SOURCE),
    await loadExchangeRates(deps.prisma),
  );
  const answer = await chosen.gateway.complete(
    {
      messages: [
        { role: "system", content: SORTING_PROMPT },
        {
          role: "user",
          content: sortingRequest({
            now: utcToLocal(new Date(), context.timeZone),
            timeZone: context.timeZone,
            intakes,
            questions: context.questions,
            previous: context.previous.map((item) => ({
              intake: `${item.slug}.${item.intake}`,
              input: item.values,
            })),
            answer: job.text,
          }),
        },
      ],
      meter,
    },
    AbortSignal.timeout(TIMEOUT_MS),
  );
  await meter.add(chosen.gateway.role, answer.usage);
  return readSorted(answer.content, intakes);
}

const lines = (items: readonly CardItem[], intakes: readonly IntakeInfo[], language: string) =>
  items
    .map((item) => {
      const target = intakes.find(
        (candidate) => candidate.slug === item.slug && candidate.intake.id === item.intake,
      );
      const title = target?.intake.title[toLocale(language)] ?? item.intake;
      return `• ${title}: ${Object.values(item.values).map(String).join(", ")}`;
    })
    .join("\n");

/** One run of the queue: the question waits in `working` until the card or the reason it could not be made */
export function sortAnswer(
  deps: SortDeps,
  job: SortJob,
  warn: (message: string) => void,
): Promise<void> {
  return runAsUser(job.userId, { type: "user", id: job.userId }, async () => {
    await loadModuleScope(deps.prisma);
    const row = await deps.prisma.agentAsk.findFirst({
      where: { id: job.askId, status: "working" },
    });
    if (!row) return;
    const payload = AskPayloadSchema.parse(row.payload);
    if (payload.kind !== "evening" && payload.kind !== "follow_up") return;
    const user = await deps.prisma.user.findUniqueOrThrow({
      where: { id: job.userId },
      select: { language: true, timezone: true },
    });
    const intakes = intakesFor(
      deps.modules,
      await readAskSettings(deps.prisma, job.userId),
      payload,
    );
    let items: CardItem[] = [];
    let error: string | null = null;
    try {
      if (intakes.length === 0) throw new AppError(AskErrors.ASK_INTAKE_UNAVAILABLE);
      items = await ask(deps, job, intakes, {
        timeZone: user.timezone,
        questions:
          payload.kind === "evening" ? payload.gaps.map((gap) => gap.question) : [row.title],
        previous: payload.card,
      });
      if (items.length === 0) error = AskErrors.ASK_NOTHING_FOUND;
    } catch (failure: unknown) {
      const known =
        failure instanceof AppError ? failure : toAiError(failure, (text) => redact(text));
      error = known.code;
      warn(`answer to ${job.askId} was not sorted: ${known.code}`);
    }
    // an earlier card stays when the correction of it could not be read
    const card = items.length > 0 ? items : payload.card;
    const changed = await deps.prisma.agentAsk.updateMany({
      where: { id: row.id, status: "working" },
      data: {
        status: card.length > 0 ? "ready" : "open",
        error,
        payload: toJson({ ...payload, card }),
        expiresAt: new Date(Date.now() + LIFETIME_MS),
      },
    });
    if (changed.count === 0) return;
    if (row.answeredIn !== "telegram") return settleNotification(deps.prisma, row.id);
    const texts = askTexts(user.language);
    await notifyAsk(
      deps.prisma,
      {
        id: row.id,
        userId: job.userId,
        title:
          error === null ? texts.card : error === "ASK_NOTHING_FOUND" ? row.title : texts.failed,
        body:
          error === null
            ? lines(card, intakes, user.language)
            : error === "ASK_NOTHING_FOUND"
              ? texts.nothing
              : "",
      },
      null,
    );
  });
}
