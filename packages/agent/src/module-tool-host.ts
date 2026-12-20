import type { ModuleGuide, ToolPreview } from "@mosaic/sdk";
import type { ToolCallContext, ToolHost, ToolSpec } from "./ports.ts";
import type { ToolGroup } from "./tool-groups.ts";

/** What the agent needs from the module manager; ModuleManager satisfies it as is */
export interface ModuleToolSource {
  listTools(): ToolSpec[];
  toolInfo(name: string): ToolSpec | undefined;
  callTool(name: string, input: unknown, context: ToolCallContext): Promise<unknown>;
  previewTool(name: string, input: unknown, context: ToolCallContext): Promise<ToolPreview | null>;
  summarizeTool(name: string, input: unknown, context: ToolCallContext): Promise<string | null>;
  undoTool(name: string, input: unknown, context: ToolCallContext): Promise<unknown>;
  skills?(): ModuleGuide[];
  toolGroups?(): ToolGroup[];
}

/** Tools of installed modules as one ToolHost; core tools (plan, ask, memory) join through a composite later */
export function moduleToolHost(source: ModuleToolSource): ToolHost {
  return {
    list: () => source.listTools(),
    find: (name) => source.toolInfo(name),
    run: (name, input, context) => source.callTool(name, input, context),
    summary: (name, input, context) => source.summarizeTool(name, input, context),
    preview: (name, input, context) => source.previewTool(name, input, context),
    // a module undoes from its own input; only the core tools need the stored output
    undo: (name, input, context) => source.undoTool(name, input, context),
    ...(source.skills && { skills: () => source.skills?.() ?? [] }),
    ...(source.toolGroups && { groups: () => source.toolGroups?.() ?? [] }),
  };
}
