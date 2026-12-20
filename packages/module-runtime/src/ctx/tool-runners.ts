import { widgetRun } from "@mosaic/core";
import type { ToolRunContext } from "@mosaic/sdk";
import type { ToolCallContext } from "../instance.ts";
import { toolAttachments } from "./attachments.ts";
import type { CtxEnv } from "./env.ts";
import type { ModuleRuntime } from "./module-runtime.ts";
import { registeredOf } from "./registrations.ts";

const TOOL_TIMEOUT_MS = 30_000;
// the line about a call only words it, the run does not wait long for it
const SUMMARY_TIMEOUT_MS = 5_000;

/** A tool stops at its own limit, or sooner when the widget that called it stopped waiting */
function toolSignal(): AbortSignal {
  const limit = AbortSignal.timeout(TOOL_TIMEOUT_MS);
  const widget = widgetRun();
  return widget ? AbortSignal.any([widget.signal, limit]) : limit;
}

type ToolRunners = "runTool" | "previewTool" | "summarizeTool" | "undoTool";

export function toolRunners(env: CtxEnv): Pick<ModuleRuntime, ToolRunners> {
  const { registered, grants, call } = env;
  // built field by field: a tool sees nothing else of what the core carries with a call
  const contextOf = (context: ToolCallContext, signal: AbortSignal): ToolRunContext => {
    const { userId, locale, timeZone, attachmentPass } = context;
    return {
      userId,
      locale,
      timeZone,
      signal,
      ...(attachmentPass !== undefined &&
        grants.permissions.attachments && {
          attachments: toolAttachments(call, attachmentPass),
        }),
    };
  };
  return {
    async runTool(name, input, context) {
      const tool = registeredOf(registered.tools, "tool", name);
      // validated here so a host never trusts the caller's shape
      const parsed = tool.input.parse(input);
      return tool.run({ input: parsed, ctx: contextOf(context, toolSignal()) });
    },
    async previewTool(name, input, context) {
      const tool = registeredOf(registered.tools, "tool", name);
      if (!tool.preview) return null;
      return tool.preview({
        input: tool.input.parse(input),
        ctx: contextOf(context, AbortSignal.timeout(TOOL_TIMEOUT_MS)),
      });
    },
    async summarizeTool(name, input, context) {
      const tool = registeredOf(registered.tools, "tool", name);
      if (!tool.summary) return null;
      return tool.summary({
        input: tool.input.parse(input),
        ctx: contextOf(context, AbortSignal.timeout(SUMMARY_TIMEOUT_MS)),
      });
    },
    async undoTool(name, input, context) {
      const tool = registered.tools.get(name);
      if (!tool?.undo) throw new Error(`Tool ${name} cannot be undone`);
      return tool.undo({
        input: tool.input.parse(input),
        ctx: contextOf(context, AbortSignal.timeout(TOOL_TIMEOUT_MS)),
      });
    },
  };
}
