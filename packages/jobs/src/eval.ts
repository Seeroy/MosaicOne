import type { EvalJob, EvalJobRun } from "@mosaic/agent/evals";
import { createDigestTool } from "./digest.ts";
import { buildJobPrompt } from "./prompt.ts";
import { JOB_MAX_STEPS, JobFormatSchema } from "./schemas.ts";
import { createSeenTool, normalizeItemKey } from "./seen.ts";

/** the real prompt and tools of a run, with delivered items kept in memory instead of the database */
export function jobEvalRun(job: EvalJob, language: string): EvalJobRun {
  const format = JobFormatSchema.parse(job.format);
  const delivered = new Set(job.seen.map(normalizeItemKey));
  const seen = createSeenTool(async (items) => {
    const keyed = items.map((item) => ({ ...item, key: normalizeItemKey(item.key) }));
    const fresh = keyed.filter((item) => !delivered.has(item.key));
    const known = keyed.filter((item) => delivered.has(item.key));
    for (const item of fresh) delivered.add(item.key);
    return { fresh, seen: known };
  });
  const digest =
    format === "auto" || format === "digest"
      ? [createDigestTool({ jobId: "eval-job", title: job.title, language, canNote: false })]
      : [];
  return {
    text: buildJobPrompt({
      title: job.title,
      instruction: job.instruction,
      adjustments: job.adjustments,
      language,
      sources: job.sources,
      format,
    }),
    tools: [seen, ...digest],
    maxSteps: JOB_MAX_STEPS,
  };
}
