import { z } from "zod";
import { ASK_USER, UPDATE_PLAN } from "../control-tools.ts";
import {
  isPlanFinished,
  PlanInputSchema,
  planNeedsApproval,
  QuestionInputSchema,
} from "../plan.ts";
import { type CallRequest, holdForOwner, type LoopState, rejected } from "./state.ts";

export async function handlePlan(
  state: LoopState,
  { spec, call, input }: CallRequest,
): Promise<string> {
  const { params } = state;
  if (!params.plans || !params.conversationId)
    return JSON.stringify({ error: "Plans are not available here" });
  const parsed = PlanInputSchema.safeParse(input);
  if (!parsed.success) return rejected(state, spec.name, z.prettifyError(parsed.error));
  const plan = parsed.data;
  const title = await state.titleFor(spec, plan);
  const made = { callId: call.id, name: UPDATE_PLAN, title, kind: "plan", input: plan } as const;
  const current = await params.plans.current(params.conversationId);
  if (
    planNeedsApproval(current, plan, params.planApproval ?? "soft") &&
    (await state.level()) !== "auto_plus"
  ) {
    await holdForOwner(
      state,
      { ...made, preview: { kind: "plan", steps: plan.steps } },
      async () => {
        state.holdWrites = true;
      },
    );
    state.errors.worked();
    return JSON.stringify({
      status: "pending_confirmation",
      note: "The plan waits for the owner's approval. Do not start it and do not call update_plan again.",
    });
  }
  // a finished plan is cleared, an ordinary one is stored and shown as a live checklist
  await params.plans.saveForRun(params.runId, isPlanFinished(plan) && !params.task ? null : plan);
  await params.toolCalls.create({ ...made, runId: params.runId, status: "ok", reversible: false });
  await params.sink.publish(params.runId, { type: "plan.updated", steps: plan.steps });
  state.errors.worked();
  return JSON.stringify({ ok: true, steps: plan.steps.length });
}

export async function handleAsk(
  state: LoopState,
  { spec, call, input }: CallRequest,
): Promise<string> {
  const parsed = QuestionInputSchema.safeParse(input);
  if (!parsed.success) return rejected(state, spec.name, z.prettifyError(parsed.error));
  const question = parsed.data;
  await holdForOwner(
    state,
    {
      callId: call.id,
      name: ASK_USER,
      title: await state.titleFor(spec, question),
      kind: "ask",
      input: question,
      preview: {
        kind: "question",
        question: question.question,
        options: question.options,
        multiple: question.multiple,
        allowCustom: question.allowCustom,
      },
    },
    async (toolCallId) => {
      state.holdWrites = true;
      await state.held(toolCallId, true);
    },
  );
  state.errors.worked();
  return JSON.stringify({
    status: "pending_confirmation",
    note: "The owner has been asked. Stop and wait for the answer; do not ask again.",
  });
}
