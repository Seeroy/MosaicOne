import type { MessageList, ToolActivity } from "@mosaic/api-client";
import { UiNodeSchema } from "@mosaic/renderer";
import type { ToolLineView } from "./chat-state.ts";
import { type DecidedCardView, decidedCard } from "./decided.ts";
import type { MessageView } from "./MessageRow";

interface RunTools {
  tools: Map<string, ToolLineView[]>;
  decisions: Map<string, DecidedCardView[]>;
  /** start time of each run, to place cards of runs that left no message */
  startedAt: Map<string, Date>;
}

type StoredMessage = MessageList["messages"][number];

const toolLine = (call: ToolActivity): ToolLineView | null => {
  // plans and questions are cards, undecided calls never happened
  if (call.kind === "plan" || call.kind === "ask") return null;
  if (call.status === "pending" || call.status === "declined" || call.status === "expired") {
    return null;
  }
  return {
    callId: call.id,
    name: call.name,
    title: call.title,
    status: call.status === "error" ? "failed" : "ok",
    undoable: call.undoable,
    toolCallId: call.id,
    undone: call.status === "undone",
    withoutCard: call.withoutCard,
    artifact: call.artifact,
    view: UiNodeSchema.safeParse(call.view).data ?? null,
  };
};

function byRun(calls: readonly ToolActivity[]): RunTools {
  const tools = new Map<string, ToolLineView[]>();
  const decisions = new Map<string, DecidedCardView[]>();
  const startedAt = new Map<string, Date>();
  for (const call of calls) {
    if (!startedAt.has(call.runId)) startedAt.set(call.runId, new Date(call.createdAt));
    const decided = decidedCard(call);
    if (decided) decisions.set(call.runId, [...(decisions.get(call.runId) ?? []), decided]);
    // a decided card is on its folded line unless it also showed something
    if (decided && call.view === null && call.artifact === null) continue;
    const line = toolLine(call);
    if (line) tools.set(call.runId, [...(tools.get(call.runId) ?? []), line]);
  }
  return { tools, decisions, startedAt };
}

/** Variants of one answer share a row, the rest are paged */
function storedRows(
  stored: readonly StoredMessage[],
  runs: RunTools,
  chosen: ReadonlyMap<string, number>,
  target: string | null,
): MessageView[] {
  const groups = new Map<string, StoredMessage[]>();
  for (const message of stored) {
    if (message.role !== "assistant") continue;
    const group = message.variantOf ?? message.id;
    groups.set(group, [...(groups.get(group) ?? []), message]);
  }
  const rows: MessageView[] = [];
  const shown = new Set<string>();
  for (const message of stored) {
    const group = message.role === "assistant" ? (message.variantOf ?? message.id) : null;
    const variants = group === null ? [] : (groups.get(group) ?? []);
    if (group !== null && variants.length > 1) {
      if (shown.has(group)) continue;
      shown.add(group);
    }
    // a search may point to an earlier variant, show that one
    const wanted = variants.findIndex((variant) => variant.id === target);
    const index =
      group !== null && variants.length > 1
        ? Math.min(
            chosen.get(group) ?? (wanted === -1 ? variants.length - 1 : wanted),
            variants.length - 1,
          )
        : 0;
    const current = group !== null && variants.length > 1 ? (variants[index] ?? message) : message;
    // tools are drawn above the answer, so only the assistant row has them
    const runId = current.role === "assistant" ? current.runId : null;
    rows.push({
      id: current.id,
      role: current.role,
      channel: current.channel,
      text: current.text,
      runId: current.runId,
      partId: current.partId,
      usage: current.usage,
      fallback: current.fallback,
      attachments: current.attachments,
      job: current.job,
      queued: current.queued,
      variant:
        group !== null && variants.length > 1
          ? { groupId: group, index, count: variants.length }
          : null,
      tools: runId ? (runs.tools.get(runId) ?? []) : [],
      decisions: runId ? (runs.decisions.get(runId) ?? []) : [],
      createdAt: new Date(current.createdAt),
    });
  }
  return rows;
}

/** A run that stopped at a card without text still needs a row, so does a cut off one */
function addSilentRuns(rows: MessageView[], runs: RunTools, interruptedRunId: string | null): void {
  const answered = new Set(rows.flatMap((row) => (row.role === "assistant" ? [row.runId] : [])));
  const silent = new Set(runs.decisions.keys());
  if (interruptedRunId !== null && runs.tools.has(interruptedRunId)) silent.add(interruptedRunId);
  for (const runId of silent) {
    if (answered.has(runId)) continue;
    const at = runs.startedAt.get(runId) ?? new Date(0);
    const after = rows.findIndex((item) => item.createdAt > at);
    const index = after === -1 ? rows.length : after;
    rows.splice(index, 0, {
      id: `run:${runId}`,
      role: "assistant",
      channel: "agent",
      text: "",
      runId,
      // a card without words sits in the talk it follows
      partId: rows[index - 1]?.partId ?? null,
      usage: null,
      fallback: null,
      attachments: [],
      job: null,
      queued: false,
      variant: null,
      tools: runs.tools.get(runId) ?? [],
      decisions: runs.decisions.get(runId) ?? [],
      createdAt: at,
    });
  }
}

export function chatRows(
  history: MessageList | undefined,
  chosen: ReadonlyMap<string, number>,
  target: string | null,
): MessageView[] {
  const runs = byRun(history?.toolCalls ?? []);
  const rows = storedRows(history?.messages ?? [], runs, chosen, target);
  addSilentRuns(rows, runs, history?.interruptedRunId ?? null);
  return rows;
}
