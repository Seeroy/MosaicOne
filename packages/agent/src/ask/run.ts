import { toLocale } from "@mosaic/i18n";
import { AiErrors, type ModelGateway, type UsageMeter } from "@mosaic/ai";
import { AppError } from "@mosaic/core";
import { AgentErrors } from "../errors.ts";
import { runLoop } from "../loop.ts";
import type { EventSink, ToolCallContext, ToolCallStore, ToolHost } from "../ports.ts";
import { redactSecrets } from "../redact.ts";
import { composeAnswer } from "./answer.ts";
import type { AskLink } from "./contract.ts";
import { FindBook } from "./find-book.ts";
import { askPrompt } from "./prompt.ts";
import { type AskToolsOptions, createAskTools } from "./tools.ts";

/** model calls with tools; the loop adds one more without them to get the answer */
export const ASK_MAX_STEPS = 3;

export interface AskRunDeps extends Omit<AskToolsOptions, "book"> {
  /** names the question in the calls of the loop */
  id: string;
  gateway: ModelGateway;
  meter: UsageMeter;
  context: ToolCallContext;
  question: string;
  signal: AbortSignal;
  secrets?: readonly string[] | undefined;
  /** told about every call, for tests and evals */
  toolCalls?: ToolCallStore | undefined;
  now?: (() => Date) | undefined;
}

const NOTHING = { ru: "Ничего подходящего не нашлось", en: "Nothing fitting was found" } as const;

// a question leaves no conversation behind: its calls are not stored and nobody follows its events
const forgetfulCalls: ToolCallStore = {
  create: async (call) => ({
    ...call,
    id: call.callId,
    output: call.output ?? null,
    preview: call.preview ?? null,
    view: call.view ?? null,
    error: call.error ?? null,
    undoUntil: call.undoUntil ?? null,
    withoutCard: false,
    broughtContent: false,
    step: call.step ?? 0,
  }),
  update: async () => {
    throw new Error("A question to the search has no cards to decide");
  },
  get: async () => null,
};
const silent: EventSink = { publish: async () => undefined };

/** one question agent that cannot write: no writing tools, and draftOnly would stop one anyway (ADR-0050) */
export async function runAsk(deps: AskRunDeps): Promise<{ text: string; links: AskLink[] }> {
  if (!deps.gateway.role.tools) throw new AppError(AgentErrors.AI_SEARCH_NO_TOOLS);
  const book = new FindBook();
  const tools: ToolHost = createAskTools({ ...deps, book });
  const secrets = deps.secrets ?? [];
  const now = deps.now ?? ((): Date => new Date());
  const result = await runLoop({
    runId: deps.id,
    gateway: deps.gateway,
    tools,
    toolCalls: deps.toolCalls ?? forgetfulCalls,
    sink: silent,
    meter: deps.meter,
    context: deps.context,
    messages: [
      {
        role: "system",
        content: askPrompt({
          now: now(),
          timeZone: deps.context.timeZone,
          locale: deps.context.locale,
          tools: tools.list(),
        }),
      },
      { role: "user", content: redactSecrets(deps.question, secrets) },
    ],
    signal: deps.signal,
    maxSteps: ASK_MAX_STEPS,
    secrets,
    draftOnly: true,
    now,
  });
  if (result.status === "stopped") throw new AppError(AiErrors.AI_TIMEOUT);
  const answer = composeAnswer(redactSecrets(result.reply, secrets), book);
  if (answer.text !== "") return answer;
  return { text: NOTHING[toLocale(deps.context.locale)], links: [] };
}
