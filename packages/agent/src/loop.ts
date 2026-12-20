import { replaysReasoning, type ProviderState, type StreamedMessage } from "@mosaic/ai";
import type {
  ChatCompletionAssistantMessageParam,
  ChatCompletionMessageFunctionToolCall,
  ChatCompletionMessageParam,
} from "openai/resources/chat/completions";
import { AgentErrors } from "./errors.ts";
import { reachedCostLimit } from "./forced-end.ts";
import { modelStep } from "./loop/model.ts";
import { DEFAULT_MAX_STEPS, type LoopParams, type LoopResult } from "./loop/params.ts";
import { type LoopState, loopState } from "./loop/state.ts";
import { handleCall } from "./loop/tool-call.ts";
import { toolDefinitions } from "./loop/tools.ts";
import type { ToolSpec } from "./ports.ts";

// DeepSeek in reasoning mode returns and expects back reasoning_content, which the SDK types do not have
type AssistantTurn = ChatCompletionAssistantMessageParam & {
  reasoning_content?: string;
  provider_state?: ProviderState;
};

function assistantTurn(params: LoopParams, message: StreamedMessage): AssistantTurn {
  return {
    role: "assistant",
    content: message.content || null,
    tool_calls: message.toolCalls,
    ...(message.state && { provider_state: message.state }),
    // without it DeepSeek in reasoning mode answers 400 on the next step
    ...((params.replayReasoning ?? replaysReasoning(params.gateway.role)) &&
      message.reasoning !== undefined && { reasoning_content: message.reasoning }),
  };
}

/** The results of the calls of one answer, as messages in the order the model made the calls */
async function answerCalls(
  state: LoopState,
  specs: ReadonlyMap<string, ToolSpec>,
  calls: readonly ChatCompletionMessageFunctionToolCall[],
): Promise<ChatCompletionMessageParam[]> {
  // plans and questions go first: if one waits for the owner, the writes of this step wait with it
  const controls = (call: ChatCompletionMessageFunctionToolCall): boolean => {
    const kind = specs.get(call.function.name)?.kind;
    return kind === "plan" || kind === "ask";
  };
  const ordered = [...calls.filter(controls), ...calls.filter((call) => !controls(call))];
  state.holdWrites = state.blocked;
  const results = new Map<string, string>();
  for (const call of ordered) {
    results.set(call.id, await handleCall(state, specs, call));
    // the model is not asked again, so the calls left of this answer are not run
    if (state.errors.stuck()) break;
  }
  return calls.map((call) => ({
    role: "tool",
    tool_call_id: call.id,
    content: results.get(call.id) ?? "{}",
  }));
}

/** transport independent; reversible writes get "Undo", other writes become cards unless the owner allowed them */
export async function runLoop(params: LoopParams): Promise<LoopResult> {
  const { gateway, sink, runId, signal } = params;
  const maxSteps = params.maxSteps ?? DEFAULT_MAX_STEPS;
  const state = loopState(params);
  const { pending } = state;
  // read anew before every step: a run may load more tools as it goes
  let offered = toolDefinitions(params.tools.list());
  const messages = [...params.messages];
  const model = modelStep(params, messages, () => offered.defs, state.now);

  let steps = 0;
  const stopped = (): LoopResult => ({ status: "stopped", reply: model.reply(), steps, pending });

  try {
    for (;;) {
      if (signal.aborted) return stopped();
      const limitReached = steps >= maxSteps;
      if (limitReached) {
        messages.push({
          role: "system",
          content:
            "The step limit for this request is reached. Do not call tools. Write what has been done and what is still left.",
        });
      }
      offered = toolDefinitions(params.tools.list());
      const message = await model.ask(!limitReached && offered.defs.length > 0);
      steps += 1;
      state.step = steps;
      await params.meter.add(gateway.role, message.usage);
      model.settle(message.content);
      // an answer that is already whole is kept even when it was the one to reach the cost limit
      const whole = message.toolCalls.length === 0 && reachedCostLimit(signal);
      // a cut stream ends quietly: what came of it is kept, and none of its calls run
      if (signal.aborted && !whole) return stopped();
      if (message.toolCalls.length === 0 || limitReached) break;

      messages.push(assistantTurn(params, message));
      messages.push(...(await answerCalls(state, offered.byModelName, message.toolCalls)));
      const stuck = state.errors.stuck();
      if (stuck)
        return {
          status: "failed",
          reply: model.reply(),
          steps,
          pending,
          error: {
            code: AgentErrors.AGENT_TOOL_ERROR_REPEATED,
            params: { tool: stuck.tool },
            detail: stuck.message,
          },
        };
    }
  } catch (error: unknown) {
    // the owner's stop is not a failure: what arrived so far is kept
    if (signal.aborted) return stopped();
    throw error;
  }
  const reply = model.reply();
  void sink.publish(runId, { type: "text", text: reply });
  return {
    status: pending.length > 0 ? "awaiting_confirmation" : "completed",
    reply,
    steps,
    pending,
  };
}
