import { UsageTotalsSchema } from "@mosaic/ai";
import type { Database } from "@mosaic/core";
import type { RunSpend } from "@mosaic/telegram";
import { z } from "zod";

const FallbackSchema = z.object({ from: z.string(), to: z.string() });

// a provider's search is recorded under the model with this mark
const SEARCH_MARK = /:web-search$/;

/** The totals the run keeps, which the web shows too, with the models of its calls; null when there were none */
export async function readRunSpend(
  prisma: Database,
  userId: string,
  runId: string,
): Promise<RunSpend | null> {
  const run = await prisma.agentRun.findFirst({
    where: { id: runId, userId },
    select: { usage: true, fallback: true },
  });
  const totals = UsageTotalsSchema.safeParse(run?.usage);
  if (!run || !totals.success) return null;
  const calls = await prisma.aiUsage.findMany({
    // the voice that reads the answer aloud is not part of the totals under it
    where: { userId, source: `run:${runId}`, role: { not: "tts" } },
    orderBy: { createdAt: "asc" },
    select: { model: true, role: true },
  });
  const { promptTokens, completionTokens, costUsd } = totals.data;
  // a run that called no model costs nothing to tell; an unknown cost means a call reported nothing
  if (calls.length === 0 && promptTokens === 0 && completionTokens === 0 && costUsd !== null)
    return null;
  const fallback = FallbackSchema.safeParse(run.fallback).data ?? null;
  const named = calls.map((call) => ({ ...call, model: call.model.replace(SEARCH_MARK, "") }));
  const answered = fallback?.to ?? named.findLast((call) => call.role === "chat")?.model;
  const models = new Set(
    [answered, ...named.map((call) => call.model)].filter(
      (model) => model !== undefined && model !== fallback?.from,
    ),
  );
  return {
    models: [...models].filter((model) => model !== undefined),
    fallbackFrom: fallback?.from ?? null,
    inputTokens: promptTokens,
    cachedTokens: totals.data.cachedTokens,
    outputTokens: completionTokens,
    reasoningTokens: totals.data.reasoningTokens,
    costRub: totals.data.costRub,
    costUsd,
    billed: totals.data.billed,
    billedMissing: totals.data.billedMissing,
    tariff: totals.data.tariff,
  };
}
