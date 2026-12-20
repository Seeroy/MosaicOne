import { AppError, CommonErrors } from "@mosaic/core";
import {
  assembleContext,
  type ContextInput,
  DEFAULT_CONTEXT_TOKENS,
  fixedTokens,
  historyRoom,
  MAIN_HISTORY_TOKENS,
  splitHistory,
  tokensOf,
} from "./context.ts";
import { toolsForMode } from "./modes.ts";
import type { Plan } from "./plan.ts";
import type { MemoryStore, ToolHost } from "./ports.ts";
import {
  excerptBudgetChars,
  excerptsOf,
  excerptsText,
  type ProjectForPrompt,
  queryStems,
} from "./project-context.ts";
import type { PromptInput } from "./prompt.ts";
import { redactSecrets } from "./redact.ts";
import type { RunInput, RunnerDeps } from "./runner.ts";
import { groupOf } from "./tool-groups.ts";
import { openShelf, type Shelf } from "./tool-shelf.ts";

// about 3k tokens of memory in the prompt
const MEMORY_BUDGET_CHARS = 12_000;
const HISTORY_LIMIT = 400;
// after a summary the history takes only part of its room, so the next summary is many messages away
const KEPT_AFTER_SUMMARY = 0.5;

type PromptMemory = Awaited<ReturnType<MemoryStore["forPrompt"]>>;

/** The project block carries its own memory file, so the general memory block does not repeat it */
const withoutFile = (memory: PromptMemory, path: string | undefined): PromptMemory => ({
  always: memory.always.filter((file) => file.path !== path),
  toc: memory.toc.filter((file) => file.path !== path),
});

const emptyHost: ToolHost = {
  list: () => [],
  find: () => undefined,
  run: async () => {
    throw new AppError(CommonErrors.FORBIDDEN);
  },
  preview: async () => null,
  undo: async () => {
    throw new AppError(CommonErrors.FORBIDDEN);
  },
};

/** Passages of the project's files that match what is asked, with the secrets hidden */
async function projectExcerpts(
  deps: RunnerDeps,
  input: RunInput,
  project: ProjectForPrompt | undefined,
  secrets: readonly string[],
): Promise<string> {
  const stored = (project?.files?.total ?? 0) > 0 || (project?.records?.total ?? 0) > 0;
  if (!deps.project || !stored) return "";
  const stems = queryStems(input.projectQuery ?? input.userText);
  if (stems.length === 0) return "";
  const budget = excerptBudgetChars(deps.gateway.role.contextTokens ?? DEFAULT_CONTEXT_TOKENS);
  const found = excerptsOf(await deps.project.documents(stems), stems, budget);
  return redactSecrets(excerptsText(found), secrets);
}

/** Opens the tools of the run and loads what the request already points at */
async function shelfOf(
  deps: RunnerDeps,
  input: RunInput,
  host: ToolHost,
  project: ProjectForPrompt | undefined,
  plan: Plan | null,
): Promise<Shelf> {
  const store = deps.loadedTools;
  const partId = input.partId ?? null;
  const hints = input.hints;
  return openShelf({
    host,
    loaded: (await store?.read(input.conversationId, partId)) ?? [],
    texts: [
      input.userText,
      ...(hints?.texts ?? []),
      ...(project ? [project.title, project.instruction] : []),
      ...(plan?.steps.map((step) => step.text) ?? []),
    ],
    pointed: [
      ...(hints?.tools.flatMap((name) => {
        const spec = host.find(name);
        return (spec && groupOf(spec)) ?? [];
      }) ?? []),
      ...(hints?.groups ?? []),
      ...(project?.records?.listed.map((record) => record.module) ?? []),
    ],
    limits: deps.toolLimits,
    save: store && ((groups) => store.save(input.conversationId, partId, groups)),
  });
}

async function promptOf(
  deps: RunnerDeps,
  input: RunInput,
  { tools, catalog }: Shelf,
  project: ProjectForPrompt | undefined,
  plan: Plan | null,
): Promise<PromptInput> {
  const memory =
    input.mode === "clean" || !deps.memory
      ? undefined
      : await deps.memory.forPrompt(MEMORY_BUDGET_CHARS);
  return {
    now: (deps.now ?? ((): Date => new Date()))(),
    timeZone: input.context.timeZone,
    locale: input.context.locale,
    mode: input.mode,
    tools: tools.list(),
    catalog,
    skills: tools.skills?.() ?? [],
    extensions: input.mode === "hub" && deps.gateway.role.tools ? deps.extensions : undefined,
    memory: memory && withoutFile(memory, project?.memory?.path),
    project,
    plan,
    confirmation: await deps.confirmation?.level(),
  };
}

type Past = Pick<ContextInput, "history" | "summary">;

/** Folds the oldest messages into the summary once the history outgrows its room */
async function compressed(
  deps: RunnerDeps,
  input: RunInput,
  past: Past,
  room: number,
  secrets: readonly string[],
): Promise<Past> {
  if (!deps.summaries || input.mode === "clean" || tokensOf(past.history) <= room) return past;
  const { kept, older } = splitHistory(past.history, Math.floor(room * KEPT_AFTER_SUMMARY));
  const upTo = older.at(-1)?.id;
  if (upTo === undefined) return past;
  try {
    const text = await deps.summaries.summarize({
      previous: past.summary ?? null,
      messages: older,
    });
    if (text === "") return past;
    await deps.summaries.store.save(input.conversationId, input.partId ?? null, { text, upTo });
    return { history: kept, summary: text };
  } catch (error: unknown) {
    if (input.signal.aborted) throw error;
    // the answer matters more than the summary: the oldest messages are left out this time
    deps.log?.(`summary failed: ${redactSecrets(String(error), secrets)}`);
    return past;
  }
}

async function storedPast(deps: RunnerDeps, input: RunInput): Promise<Past> {
  const partId = input.partId ?? null;
  const stored =
    input.mode === "clean" ? null : await deps.summaries?.store.read(input.conversationId, partId);
  const history = await deps.conversations.history(input.conversationId, {
    limit: HISTORY_LIMIT,
    beforeMessageId: input.triggerMessageId,
    afterMessageId: stored?.upTo,
    partId,
  });
  return { history, summary: stored?.text ?? null };
}

/** Everything the model of a run is sent, and the tools it may call */
export async function prepareRun(
  deps: RunnerDeps,
  input: RunInput,
  secrets: readonly string[],
): Promise<ReturnType<typeof assembleContext> & Pick<Shelf, "tools">> {
  const past = await storedPast(deps, input);
  const available = deps.gateway.role.tools
    ? toolsForMode(deps.tools, input.mode, input.webSearch ?? false)
    : emptyHost;
  const { contextTokens } = deps.gateway.role;
  // a clean chat keeps the instruction of its project and nothing the hub stores
  const project = await deps.project?.forPrompt({ knowledge: input.mode !== "clean" });
  const excerpts = await projectExcerpts(deps, input, project, secrets);
  const plan =
    input.mode === "clean" || !deps.plans ? null : await deps.plans.current(input.conversationId);
  const shelf = await shelfOf(deps, input, available, project, plan);
  const prompt = await promptOf(deps, input, shelf, project, plan);
  const room = (summary: Past["summary"]): number =>
    deps.historyBudgetTokens ??
    historyRoom({
      contextTokens,
      fixedTokens: fixedTokens(
        { ...prompt, summary, excerpts },
        input.userContent ?? input.userText,
      ),
      cap: input.conversationKind === "main" ? MAIN_HISTORY_TOKENS : undefined,
    });
  const { history, summary } = await compressed(deps, input, past, room(past.summary), secrets);
  const context = assembleContext({
    ...prompt,
    history,
    summary,
    contextTokens,
    userText: input.userText,
    userContent: input.userContent,
    excerpts,
    historyBudgetTokens: room(summary),
  });
  return { tools: shelf.tools, ...context };
}
