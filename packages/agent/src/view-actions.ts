import { randomUUID } from "node:crypto";
import { AppError, CommonErrors } from "@mosaic/core";
import { titleOfCall } from "./call-title.ts";
import { UNDO_WINDOW_MS } from "./loop/params.ts";
import { AgentErrors } from "./errors.ts";
import type {
  AuditSink,
  ToolCallContext,
  ToolCallRecord,
  ToolCallStore,
  ToolHost,
  ToolSpec,
} from "./ports.ts";
import { redactSecrets, toolResultText } from "./redact.ts";
import { findAction, loadView, SHOW_VIEW, viewSummary, type ViewSource } from "./views.ts";

export interface ViewActionDeps {
  tools: ToolHost;
  views: ViewSource;
  toolCalls: ToolCallStore;
  audit?: AuditSink | undefined;
  secrets?: readonly string[] | undefined;
  now?: (() => Date) | undefined;
}

export type ViewChannel = "web" | "miniapp" | "telegram";

export interface ViewActionResult {
  /** done: it ran; pending: a confirmation card waits; failed: the tool refused */
  outcome: "done" | "pending" | "failed";
  /** the call the button made: the write, its card, or the view it opened */
  record: ToolCallRecord;
  /** the call whose view had the button, drawn again when the data changed */
  source: ToolCallRecord;
}

// a call an owner's button made says so in its call id: `view:<channel>:<source call>:<random>`
const CALL_ID = /^view:(web|miniapp|telegram):([^:]+):/;

export const viewCallOf = (callId: string): { channel: ViewChannel; sourceId: string } | null => {
  const match = CALL_ID.exec(callId);
  const sourceId = match?.[2];
  if (!match || !sourceId) return null;
  const channel = match[1] === "telegram" || match[1] === "miniapp" ? match[1] : "web";
  return { channel, sourceId };
};

const errorText = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

/** a view that cannot load, such as of a disabled module, keeps what it showed */
export async function refreshView(
  deps: ViewActionDeps,
  sourceId: string,
  context: ToolCallContext,
): Promise<ToolCallRecord | null> {
  const source = await deps.toolCalls.get(sourceId);
  // a digest of a job is a snapshot of what was found: there is nothing to load again
  if (!source?.view || source.name !== SHOW_VIEW) return source;
  try {
    const view = await loadView(deps.views, source.view.id, source.view.params, context);
    return await deps.toolCalls.update(source.id, { view });
  } catch {
    return source;
  }
}

type Base = Pick<ToolCallRecord, "runId" | "callId">;

/** An `open` button: another view is loaded and kept as a call of its own */
async function openView(
  deps: ViewActionDeps,
  pressed: { base: Base; source: ToolCallRecord; open: string; params: unknown },
  context: ToolCallContext,
): Promise<ViewActionResult> {
  const { base, source, open, params } = pressed;
  let view;
  try {
    view = await loadView(deps.views, open, params, context);
  } catch (error: unknown) {
    throw new AppError(AgentErrors.VIEW_UNAVAILABLE, { detail: errorText(error), cause: error });
  }
  const record = await deps.toolCalls.create({
    ...base,
    name: SHOW_VIEW,
    title: view.node.type === "card" ? view.node.title : source.title,
    kind: "read",
    input: { view: open, params: params ?? {} },
    status: "ok",
    output: JSON.stringify(viewSummary(view)),
    view,
    reversible: false,
  });
  return { outcome: "done", record, source };
}

/** The tool a button may call; a button that no longer fits its view is stale */
function toolOfButton(deps: ViewActionDeps, source: ToolCallRecord, tool: string): ToolSpec {
  const spec = deps.tools.find(tool);
  const viewId = source.view?.id ?? "";
  // a module's view calls its own module only; the digest and the core's views are the core's
  const own =
    source.name !== SHOW_VIEW ||
    deps.views.isCore?.(viewId) === true ||
    tool.startsWith(`${viewId.split(".")[0] ?? ""}.`);
  if (!spec || !own || spec.kind === "plan" || spec.kind === "ask")
    throw new AppError(AgentErrors.VIEW_ACTION_STALE);
  return spec;
}

async function runButtonTool(
  deps: ViewActionDeps,
  pressed: { base: Base; source: ToolCallRecord; spec: ToolSpec; input: unknown },
  context: ToolCallContext,
): Promise<ViewActionResult> {
  const { base, source, spec, input } = pressed;
  const secrets = deps.secrets ?? [];
  const title = await titleOfCall(deps.tools, spec, input, context, secrets);
  const call = { ...base, name: spec.name, title, kind: spec.kind, input };

  try {
    if (spec.kind === "destructive" || (spec.kind === "write" && !spec.reversible)) {
      const preview = await deps.tools.preview(spec.name, input, context);
      const record = await deps.toolCalls.create({
        ...call,
        status: "pending",
        preview,
        reversible: false,
      });
      return { outcome: "pending", record, source };
    }
    const output = await deps.tools.run(spec.name, input, context);
    const now = (deps.now ?? ((): Date => new Date()))();
    const record = await deps.toolCalls.create({
      ...call,
      status: "ok",
      output: toolResultText(output, secrets),
      reversible: spec.reversible,
      undoUntil: spec.reversible ? new Date(now.getTime() + UNDO_WINDOW_MS) : null,
    });
    if (spec.kind === "read") return { outcome: "done", record, source };
    await deps.audit?.record({
      action: "tool.write",
      toolName: spec.name,
      toolCallId: record.id,
      runId: record.runId,
      status: "ok",
      input,
    });
    return {
      outcome: "done",
      record,
      source: (await refreshView(deps, source.id, context)) ?? source,
    };
  } catch (error: unknown) {
    if (error instanceof AppError) throw error;
    const record = await deps.toolCalls.create({
      ...call,
      status: "error",
      error: redactSecrets(errorText(error), secrets).slice(0, 2000),
      reversible: false,
    });
    return { outcome: "failed", record, source };
  }
}

/** same write policy as an agent call, only actions the stored view holds are accepted (AGENTS.md rule 3) */
export async function runViewAction(
  deps: ViewActionDeps,
  request: { sourceId: string; action: unknown; channel: ViewChannel },
  context: ToolCallContext,
): Promise<ViewActionResult> {
  const source = await deps.toolCalls.get(request.sourceId);
  // a foreign call is a 404 like any foreign record: the store is scoped to the owner
  if (!source?.view) throw new AppError(CommonErrors.NOT_FOUND);
  const action = findAction(source.view.node, request.action);
  if (!action || "ask" in action || "navigate" in action)
    throw new AppError(AgentErrors.VIEW_ACTION_STALE);
  const callId = `view:${request.channel}:${source.id}:${randomUUID().slice(0, 8)}`;
  const base = { runId: source.runId, callId };

  if ("open" in action) {
    const { open, params } = action;
    return openView(deps, { base, source, open, params }, context);
  }
  const spec = toolOfButton(deps, source, action.tool);
  return runButtonTool(deps, { base, source, spec, input: action.input ?? {} }, context);
}
