import { type ModelGateway, UsageMeter } from "@mosaic/ai";
import { coreAskReaders } from "../ask/readers.ts";
import { runAsk } from "../ask/run.ts";
import { createArtifactTools } from "../artifact-tools.ts";
import { CORE_HELP, type HelpEntry } from "../core-help.ts";
import { controlToolHost } from "../control-tools.ts";
import { type CoreTool, compositeToolHost, coreToolHost } from "../core-tools.ts";
import { createHelpTool } from "../help-tool.ts";
import { createMemoryTools } from "../memory-tools.ts";
import type { HistoryMessage, ToolCallRecord, ToolHost, ToolSpec } from "../ports.ts";
import { runAgent } from "../runner.ts";
import type { ToolGroup } from "../tool-groups.ts";
import { TOOL_LIMITS, type ToolLimits } from "../tool-shelf.ts";
import { createHubSearch } from "../search/hub-search.ts";
import {
  MemoryArtifacts,
  MemoryConversation,
  MemoryEvents,
  MemoryFiles,
  MemoryPlans,
  MemoryRuns,
  MemoryToolCalls,
  memoryUsageSink,
} from "../testing/memory.ts";
import type { EvalCase, EvalJob, EvalSuite } from "./format.ts";
import { judge } from "./judge.ts";
import { evalProject, stubHost } from "./stubs.ts";

/** What a scheduled run starts from: its first message, the tools a run gets on top and its step limit */
export interface EvalJobRun {
  text: string;
  tools: readonly CoreTool[];
  maxSteps: number;
}

export interface EvalResult {
  suite: string;
  name: string;
  passed: boolean;
  /** what did not hold, one line each */
  failures: string[];
  tools: string[];
  reply: string;
  tokens: number;
  costRub: number | null;
  durationMs: number;
}

export interface EvalOptions {
  /** a fresh gateway per case, so that a scripted model of a test starts over */
  gateway: () => ModelGateway;
  rubPerUsd?: number | null | undefined;
  timeoutMs?: number | undefined;
  /** the sections of `get_help`; the ones of this package when left out */
  help?: readonly HelpEntry[] | undefined;
  /** the guides of modules a suite may name in `skills`, offered by `get_help` as installed ones are */
  modules?: readonly HelpEntry[] | undefined;
  /** the real tools a stub marked `core` borrows its shape from */
  coreSpecs?: readonly ToolSpec[] | undefined;
  /** how the modules describe their tool groups, for cases that load them on demand */
  groups?: readonly ToolGroup[] | undefined;
  /** builds the run of a `job` case; comes from the package of jobs, which stands on this one */
  jobRun?: ((job: EvalJob, locale: string) => EvalJobRun) | undefined;
}

const DEFAULT_TIMEOUT_MS = 120_000;
const RUN_ID = "eval-run";
const ON_DEMAND: ToolLimits = { ...TOOL_LIMITS, sendAll: { tools: 0, tokens: 0 } };

/** A question to the search: every query finds all the notes of the case, as a module would return them */
async function runAskCase(
  suite: EvalSuite,
  test: EvalCase & { ask: NonNullable<EvalCase["ask"]> },
  options: EvalOptions,
): Promise<EvalResult> {
  const started = performance.now();
  const toolCalls = new MemoryToolCalls();
  const rate = options.rubPerUsd ?? null;
  const meter = new UsageMeter(memoryUsageSink(), { rubPerUsd: () => rate });
  const hits = test.ask.found.map((find, index) => ({
    ...find,
    id: `n${index + 1}`,
    path: `/m/notes/n${index + 1}`,
  }));
  const notes = { provider: "notes.notes", slug: "notes", title: "Notes", hits };
  const files = new MemoryFiles();
  for (const file of test.memory) await files.write(file.path, file.content, { source: "eval" });
  let reply = "";
  let error: string | null = null;
  try {
    const answer = await runAsk({
      id: "eval-ask",
      gateway: options.gateway(),
      meter,
      hub: createHubSearch({ search: async () => [notes] }, []),
      readers: coreAskReaders(files, new MemoryArtifacts()),
      hidden: new Set(),
      context: { userId: "eval", locale: test.locale, timeZone: test.timeZone },
      question: test.user ?? "",
      signal: AbortSignal.timeout(options.timeoutMs ?? DEFAULT_TIMEOUT_MS),
      toolCalls,
      now: () => new Date(test.now),
    });
    reply = answer.text;
  } catch (failure: unknown) {
    error = failure instanceof Error ? failure.message : String(failure);
  }
  return resultOf(
    suite,
    test,
    { calls: [...toolCalls.all.values()], reply, error },
    meter,
    started,
  );
}

function resultOf(
  suite: EvalSuite,
  test: EvalCase,
  run: { calls: readonly ToolCallRecord[]; reply: string; error: string | null },
  meter: UsageMeter,
  started: number,
): EvalResult {
  const failures = judge(test, run);
  const totals = meter.totals;
  return {
    suite: suite.suite,
    name: test.name,
    passed: failures.length === 0,
    failures,
    tools: run.calls.map((call) => call.name),
    reply: run.reply,
    tokens: totals.promptTokens + totals.completionTokens,
    costRub: totals.costRub,
    durationMs: Math.round(performance.now() - started),
  };
}

/** The tools of a case, put together as the executor does it for a chat or for a job */
function toolsOf(
  suite: EvalSuite,
  test: EvalCase,
  options: EvalOptions,
  run: {
    job: EvalJobRun | null;
    files: MemoryFiles;
    artifacts: MemoryArtifacts;
    inProject: boolean;
  },
): ToolHost {
  const { job, files, artifacts, inProject } = run;
  const help = options.help ?? CORE_HELP;
  const modules = options.modules ?? [];
  const skills = suite.skills.map((slug) => {
    const section = [...help, ...modules].find((item) => item.slug === slug);
    if (!section) throw new Error(`${suite.suite}: no guide for ${slug}`);
    return section;
  });
  const memoryTools = createMemoryTools({ store: files, runId: RUN_ID });
  const artifactTools = createArtifactTools({ store: artifacts, inProject });
  // a run of a job gets no plan or question tools and only reads memory and artifacts
  const own = job
    ? [
        coreToolHost(memoryTools.filter((tool) => tool.kind === "read")),
        coreToolHost(artifactTools.filter((tool) => tool.kind === "read")),
        coreToolHost(job.tools),
      ]
    : [controlToolHost, coreToolHost(memoryTools), coreToolHost(artifactTools)];
  return compositeToolHost([
    ...own,
    coreToolHost([createHelpTool({ skills: () => modules }, help)]),
    stubHost([...suite.tools, ...test.tools], options.coreSpecs ?? [], skills, options.groups),
  ]);
}

function jobRunOf(suite: EvalSuite, test: EvalCase, options: EvalOptions): EvalJobRun | null {
  if (!test.job) return null;
  if (!options.jobRun) throw new Error(`${suite.suite}: ${test.name}: no builder of job runs`);
  return options.jobRun(test.job, test.locale);
}

export async function runCase(
  suite: EvalSuite,
  test: EvalCase,
  options: EvalOptions,
): Promise<EvalResult> {
  if (test.ask) return runAskCase(suite, { ...test, ask: test.ask }, options);
  const started = performance.now();
  const files = new MemoryFiles();
  for (const file of test.memory) {
    await files.write(file.path, file.content, { source: "eval", alwaysInContext: file.always });
  }
  const history: HistoryMessage[] = test.history.map((message) => ({ ...message }));
  const conversations = new MemoryConversation(history);
  const toolCalls = new MemoryToolCalls();
  const runs = new MemoryRuns();
  const rate = options.rubPerUsd ?? null;
  const meter = new UsageMeter(memoryUsageSink(), { rubPerUsd: () => rate });
  const job = jobRunOf(suite, test, options);
  const artifacts = new MemoryArtifacts();
  const project = test.project ? await evalProject(test.project, artifacts) : undefined;
  const tools = toolsOf(suite, test, options, {
    job,
    files,
    artifacts,
    inProject: project !== undefined,
  });
  await runAgent(
    {
      gateway: options.gateway(),
      tools,
      ...(job && { draftOnly: true, maxSteps: job.maxSteps }),
      toolLimits: test.onDemand ? ON_DEMAND : undefined,
      toolCalls,
      conversations,
      runs,
      sink: new MemoryEvents(),
      meter,
      memory: files,
      project,
      plans: new MemoryPlans(),
      now: () => new Date(test.now),
    },
    {
      runId: RUN_ID,
      conversationId: "eval",
      triggerMessageId: "eval-message",
      userText: job?.text ?? test.user ?? "",
      context: { userId: "eval", locale: test.locale, timeZone: test.timeZone },
      mode: test.mode,
      signal: AbortSignal.timeout(options.timeoutMs ?? DEFAULT_TIMEOUT_MS),
    },
  );
  const calls = [...toolCalls.all.values()];
  const reply = conversations.added.at(-1)?.text ?? "";
  const error = runs.state.result?.error?.code ?? null;
  return resultOf(suite, test, { calls, reply, error }, meter, started);
}

/** One case after another: a provider's rate limit should not decide the score */
export async function runSuite(suite: EvalSuite, options: EvalOptions): Promise<EvalResult[]> {
  const results: EvalResult[] = [];
  for (const test of suite.cases) results.push(await runCase(suite, test, options));
  return results;
}
