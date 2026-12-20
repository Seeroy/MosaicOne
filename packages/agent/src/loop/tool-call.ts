import {
  ASSISTANT_READS,
  ModuleProblem,
  moduleProblemText,
  openingShares,
  type ShareSeen,
} from "@mosaic/core";
import type { ChatCompletionMessageFunctionToolCall } from "openai/resources/chat/completions";
import { artifactRefOf } from "../artifact-tools.ts";
import { asksByDefault, keepsCard } from "../confirmation.ts";
import { errorText } from "../error-text.ts";
import { awaitOperation, LONG_WAIT_MS, LongOperation } from "../long-operation.ts";
import type { ToolSpec } from "../ports.ts";
import type { AgentPreview } from "../preview.ts";
import { toolResultText } from "../redact.ts";
import { viewOf, viewResult } from "../views.ts";
import { exfiltrationRefusal, noteOutgoing, noteResult } from "./exfiltration.ts";
import { handleAsk, handlePlan } from "./control-calls.ts";
import { BACKGROUND_STATUS, UNDO_WINDOW_MS } from "./params.ts";
import { type CallRequest, holdForOwner, type LoopState, rejected } from "./state.ts";

/** the most of an error that is stored and given back to the model */
const MAX_ERROR = 2000;

const changes = (spec: ToolSpec): boolean => spec.kind === "write" || spec.kind === "destructive";

/** Whether the call becomes a card, or runs at once only because of the confirmation level */
async function policyOf(
  state: LoopState,
  spec: ToolSpec,
): Promise<{ confirm: boolean; withoutCard: boolean }> {
  const { params } = state;
  if (params.draftOnly) return { confirm: spec.kind !== "read", withoutCard: false };
  if (!changes(spec)) return { confirm: false, withoutCard: false };
  // a write into what another person shared always waits, whatever the level and however reversible (ADR-0079)
  if (spec.sharesWrite) return { confirm: true, withoutCard: false };
  const level = await state.level();
  const everyWrite = level === "ask" && ((await params.askBeforeWrite?.()) ?? false);
  if (!asksByDefault(spec, { reversibleToo: params.task !== undefined, everyWrite }))
    return { confirm: false, withoutCard: false };
  const confirm = keepsCard(spec, level, spec.ownWordsDecide ? state.broughtNow : state.broughtIn);
  return { confirm, withoutCard: !confirm };
}

async function makeCard(
  state: LoopState,
  { spec, call, input }: CallRequest,
  title: string,
): Promise<string> {
  const { params } = state;
  // preview parses the input too, so a bad call is bounced back to the model before a card is made
  const previewOf = (): Promise<AgentPreview | null> =>
    params.tools.preview(spec.name, input, params.context);
  // the card of a write into shared data names the owner, which only a read that opens the grant can tell
  const preview = await (spec.sharesWrite
    ? openingShares(ASSISTANT_READS, previewOf)
    : previewOf());
  // what such a card returns, the next step depends on: a write on another platform, a script
  const waits = params.task !== undefined && spec.reportsBack === true;
  await holdForOwner(
    state,
    { callId: call.id, name: spec.name, title, kind: spec.kind, input, preview },
    async (toolCallId) => {
      if (waits) state.holdWrites = true;
      await state.held(toolCallId, waits);
    },
  );
  return JSON.stringify({
    status: "pending_confirmation",
    note: "Waiting for the owner's decision. Nothing has been changed yet. Do not call this again.",
  });
}

/** only a reading in a chat the owner watches may open what others shared: a job, a task or a draft run never does */
async function runOpening(
  state: LoopState,
  { spec, input }: CallRequest,
  seen: ShareSeen,
): Promise<unknown> {
  const { params } = state;
  const run = (): Promise<unknown> => params.tools.run(spec.name, input, params.context);
  const mayOpen =
    spec.kind === "read" && params.confirmation !== undefined && !params.task && !params.draftOnly;
  return mayOpen ? openingShares({ ...ASSISTANT_READS, seen }, run) : run();
}

/** Runs the tool and waits a while for work it queued */
async function settledOutput(
  state: LoopState,
  request: CallRequest,
): Promise<{ output: unknown; background: LongOperation | undefined; shared: boolean }> {
  const { params } = state;
  const seen: ShareSeen = { opened: false };
  const output = await runOpening(state, request, seen);
  // what a call found shared stays in view of the writes that follow, even if the call itself fails later
  const shared = (): boolean => seen.opened;
  if (!(output instanceof LongOperation))
    return { output, background: undefined, shared: shared() };
  const waited = await awaitOperation(output, params.longWaitMs ?? LONG_WAIT_MS, params.signal);
  if (waited.finished) return { output: waited.value, background: undefined, shared: shared() };
  return {
    shared: shared(),
    output: {
      status: BACKGROUND_STATUS,
      note: "Not finished yet. Say that it goes on in the background and that the result will come as a separate message; do not start it again.",
    },
    background: output,
  };
}

async function recordWrite(
  state: LoopState,
  { spec, call, input }: CallRequest,
  status: "ok" | "error",
): Promise<void> {
  await state.params.audit?.record({
    action: "tool.write",
    toolName: spec.name,
    toolCallId: call.id,
    runId: state.params.runId,
    status,
    input,
  });
}

async function execute(
  state: LoopState,
  request: CallRequest,
  title: string,
  withoutCard: boolean,
): Promise<string> {
  const { params } = state;
  const { spec, call, input } = request;
  // from the attempt on: even the error of such a call carries foreign words
  if (spec.bringsContent) {
    state.broughtIn = true;
    state.broughtNow = true;
    await params.confirmation?.bringing?.();
  }
  noteOutgoing(state.exfiltration, spec, input);
  const { output, background, shared } = await settledOutput(state, request);
  if (shared) {
    state.broughtIn = true;
    state.broughtNow = true;
    await params.confirmation?.bringing?.();
  }
  // nothing can be undone before it has happened
  const undoUntil =
    spec.reversible && !background ? new Date(state.now().getTime() + UNDO_WINDOW_MS) : null;
  const view = viewOf(spec.name, output);
  // the model reads a view as text; the tree goes to the clients and the history
  const text = toolResultText(view ? viewResult(output, view) : output, state.secrets);
  noteResult(state.exfiltration, spec, text);
  const artifact = artifactRefOf(spec.name, output);
  const stored = await params.toolCalls.create({
    runId: params.runId,
    callId: call.id,
    name: spec.name,
    title,
    kind: spec.kind,
    input,
    status: "ok",
    // the stored output is what the model saw: redacted and cut
    output: text,
    view,
    reversible: spec.reversible,
    undoUntil,
    withoutCard,
    ...(shared && { broughtContent: true }),
  });
  if (changes(spec)) await recordWrite(state, request, "ok");
  await params.sink.publish(params.runId, {
    type: "tool.finished",
    callId: call.id,
    toolCallId: stored.id,
    name: spec.name,
    title,
    ok: true,
    undoable: undoUntil !== null,
    ...(withoutCard && { withoutCard }),
    ...(artifact && { artifact }),
    ...(view && { view: view.node, ...(view.widget && { widget: view.widget.kind }) }),
  });
  if (background) {
    params.onBackground?.({
      toolCallId: stored.id,
      name: spec.name,
      reversible: spec.reversible,
      operation: background,
    });
  }
  return text;
}

async function fail(
  state: LoopState,
  request: CallRequest,
  title: string,
  withoutCard: boolean,
  error: unknown,
): Promise<string> {
  const { params } = state;
  const { spec, call, input } = request;
  const message = state.redact(errorText(error)).slice(0, MAX_ERROR);
  const failed = await params.toolCalls.create({
    runId: params.runId,
    callId: call.id,
    name: spec.name,
    title,
    kind: spec.kind,
    input,
    status: "error",
    error: message,
    reversible: false,
    withoutCard,
  });
  if (withoutCard) await recordWrite(state, request, "error");
  await params.sink.publish(params.runId, {
    type: "tool.finished",
    callId: call.id,
    toolCallId: failed.id,
    name: spec.name,
    title,
    ok: false,
    undoable: false,
    ...(withoutCard && { withoutCard }),
  });
  state.errors.failed({ name: spec.name, tool: title, message });
  // phrased so that the model can fix the call and try again
  if (!(error instanceof ModuleProblem)) return JSON.stringify({ error: message });
  // a refusal the module declared: the model can tell the owner what happened in the module's own words
  const words = moduleProblemText(error, params.context.locale);
  return JSON.stringify({
    error: message,
    code: error.code,
    title: state.redact(words.title),
    explanation: state.redact(words.explanation),
    action: state.redact(words.action),
  });
}

/** One call of the model; what comes back is what the model reads as its result */
export async function handleCall(
  state: LoopState,
  specs: ReadonlyMap<string, ToolSpec>,
  call: ChatCompletionMessageFunctionToolCall,
): Promise<string> {
  const { params } = state;
  const spec = specs.get(call.function.name);
  if (!spec) {
    // its arguments were guessed without the schema, so nothing runs before the model has read it
    if (await params.tools.reveal?.(call.function.name))
      return JSON.stringify({
        status: "not_executed",
        note: "This tool was not loaded, so nothing was done. It is loaded now: call it again by its schema.",
      });
    return rejected(state, call.function.name, `Unknown tool ${call.function.name}`);
  }
  let input: unknown;
  try {
    input = JSON.parse(call.function.arguments || "{}");
  } catch {
    return rejected(
      state,
      spec.name,
      "The arguments are not valid JSON, call the tool again with a valid object",
    );
  }
  const request: CallRequest = { spec, call, input };
  if (spec.kind === "plan") return handlePlan(state, request);
  if (spec.kind === "ask") return handleAsk(state, request);
  if (state.holdWrites && changes(spec)) {
    return JSON.stringify({
      status: "not_executed",
      note: "Not done: the owner has to decide on the plan or answer the question first. You will be told when they did.",
    });
  }
  const refusal = exfiltrationRefusal(state.exfiltration, spec, input);
  if (refusal !== null) return rejected(state, spec.name, refusal);
  // worded before the run: afterwards the record the call names may be gone
  const title = await state.titleFor(spec, input);
  await params.sink.publish(params.runId, {
    type: "tool.started",
    callId: call.id,
    name: spec.name,
    title,
  });

  let withoutCard = false;
  try {
    const policy = await policyOf(state, spec);
    withoutCard = policy.withoutCard;
    const result = policy.confirm
      ? await makeCard(state, request, title)
      : await execute(state, request, title, withoutCard);
    state.errors.worked();
    return result;
  } catch (error: unknown) {
    return fail(state, request, title, withoutCard, error);
  }
}
