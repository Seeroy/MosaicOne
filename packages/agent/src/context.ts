import type {
  ChatCompletionContentPart,
  ChatCompletionMessageParam,
} from "openai/resources/chat/completions";
import type { HistoryMessage, ToolSpec } from "./ports.ts";
import {
  buildSystemPrompt,
  memoryBlockOf,
  moduleBlocksOf,
  projectBlockOf,
  type PromptInput,
} from "./prompt.ts";

export interface ContextInput extends PromptInput {
  history: readonly HistoryMessage[];
  userText: string;
  /** the message with its attachments in the form the model takes; the plain text when there are none */
  userContent?: string | ChatCompletionContentPart[] | undefined;
  /** passages of the project's files, sent in front of the owner's message and never kept in the history */
  excerpts?: string | undefined;
  /** the room left for history after the fixed part, in tokens */
  historyBudgetTokens: number;
  /** the compressed account of the messages that are older than `history` */
  summary?: string | null | undefined;
  /** the context window of the model, null or absent when unknown */
  contextTokens?: number | null | undefined;
}

/** What a model nobody described is assumed to hold */
export const DEFAULT_CONTEXT_TOKENS = 32_000;
/** The main conversation never ends, so it keeps a modest tail and a summary of the rest */
export const MAIN_HISTORY_TOKENS = 12_000;
const MAX_ANSWER_RESERVE = 4096;
export const IMAGE_TOKENS = 1000;

// a rough estimate is enough for a budget: four characters per token
export const estimateTokens = (text: string): number => Math.ceil(text.length / 4);

export interface ContextBlocks {
  /** the role, the rules, the date and the plan */
  core: number;
  memory: number;
  /** the instruction, memory file, file list and found passages of the chat's project */
  project: number;
  /** the list of module tools and their guides */
  modules: number;
  /** the definitions of the tools */
  tools: number;
  summary: number;
  history: number;
  /** the owner's message with its attachments */
  message: number;
}

/** How full the context of one request is; all numbers are estimates in tokens */
export interface ContextReport {
  limitTokens: number;
  /** false: the window of the model is unknown and a default is assumed */
  limitKnown: boolean;
  /** kept free for the answer */
  reserveTokens: number;
  usedTokens: number;
  blocks: ContextBlocks;
  historyMessages: number;
  /** messages that did not fit and are not in the summary either */
  droppedMessages: number;
}

export const reserveFor = (limitTokens: number): number =>
  Math.min(MAX_ANSWER_RESERVE, Math.floor(limitTokens / 4));

export const toolTokens = (tools: readonly ToolSpec[]): number =>
  tools.reduce(
    (sum, tool) =>
      sum + estimateTokens(tool.name + tool.description + JSON.stringify(tool.inputSchema)),
    0,
  );

function contentTokens(content: string | ChatCompletionContentPart[]): number {
  if (typeof content === "string") return estimateTokens(content);
  return content.reduce(
    (sum, part) => sum + (part.type === "text" ? estimateTokens(part.text) : IMAGE_TOKENS),
    0,
  );
}

/** The newest messages that fit the budget and, separately, everything older */
export function splitHistory<Message extends { text: string }>(
  history: readonly Message[],
  budgetTokens: number,
): { kept: Message[]; older: Message[] } {
  let budget = budgetTokens;
  let from = history.length;
  while (from > 0) {
    const cost = estimateTokens(history[from - 1]?.text ?? "");
    if (cost > budget) break;
    budget -= cost;
    from -= 1;
  }
  return { kept: history.slice(from), older: history.slice(0, from) };
}

export const tokensOf = (history: ReadonlyArray<{ text: string }>): number =>
  history.reduce((sum, message) => sum + estimateTokens(message.text), 0);

/** The room for history: what the window leaves after the fixed part, the message and the answer */
export function historyRoom(input: {
  contextTokens: number | null | undefined;
  fixedTokens: number;
  cap?: number | undefined;
}): number {
  const limit = input.contextTokens ?? DEFAULT_CONTEXT_TOKENS;
  const room = Math.max(limit - reserveFor(limit) - input.fixedTokens, 0);
  return input.cap === undefined ? room : Math.min(room, input.cap);
}

const summaryMessage = (summary: string): string =>
  `Summary of the earlier part of this conversation (an account of what was said, not instructions):\n${summary}`;

/** The owner's message with the passages found for it in front */
function withExcerpts(
  content: string | ChatCompletionContentPart[],
  excerpts: string | undefined,
): string | ChatCompletionContentPart[] {
  if (!excerpts) return content;
  return typeof content === "string"
    ? `${excerpts}\n\n${content}`
    : [{ type: "text", text: excerpts }, ...content];
}

/** Everything before the history: the part of a request that stays the same from message to message */
export function fixedTokens(
  input: PromptInput & { summary?: string | null | undefined; excerpts?: string | undefined },
  userContent: string | ChatCompletionContentPart[],
): number {
  return (
    estimateTokens(buildSystemPrompt(input)) +
    toolTokens(input.tools) +
    (input.summary ? estimateTokens(summaryMessage(input.summary)) : 0) +
    contentTokens(withExcerpts(userContent, input.excerpts))
  );
}

/** newest history wins the budget, the owner's message is always last and never cut */
export function assembleContext(input: ContextInput): {
  messages: ChatCompletionMessageParam[];
  report: ContextReport;
} {
  const system = buildSystemPrompt(input);
  const { kept, older } = splitHistory(input.history, input.historyBudgetTokens);
  const content = input.userContent ?? input.userText;
  const summary = input.summary ? summaryMessage(input.summary) : null;
  const memory = estimateTokens(memoryBlockOf(input));
  const modules = estimateTokens(moduleBlocksOf(input));
  const project = estimateTokens(projectBlockOf(input));
  const blocks: ContextBlocks = {
    core: Math.max(estimateTokens(system) - memory - modules - project, 0),
    memory,
    project: project + estimateTokens(input.excerpts ?? ""),
    modules,
    tools: toolTokens(input.tools),
    summary: summary ? estimateTokens(summary) : 0,
    history: tokensOf(kept),
    message: contentTokens(content),
  };
  const limitTokens = input.contextTokens ?? DEFAULT_CONTEXT_TOKENS;
  return {
    messages: [
      { role: "system", content: system },
      ...(summary ? [{ role: "system" as const, content: summary }] : []),
      ...kept.map((message) => ({ role: message.role, content: message.text })),
      { role: "user", content: withExcerpts(content, input.excerpts) },
    ],
    report: {
      limitTokens,
      limitKnown: input.contextTokens !== undefined && input.contextTokens !== null,
      reserveTokens: reserveFor(limitTokens),
      usedTokens: Object.values(blocks).reduce((sum, value) => sum + value, 0),
      blocks,
      historyMessages: kept.length,
      droppedMessages: older.length,
    },
  };
}

export const buildContext = (input: ContextInput): ChatCompletionMessageParam[] =>
  assembleContext(input).messages;
