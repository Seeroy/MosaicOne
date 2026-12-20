import { callLine, type ToolLabel } from "@mosaic/sdk";
import { z } from "zod";
import type { AgentPreview } from "./preview.ts";
import type { AgentToolKind, ToolCallContext, ToolHost, ToolSpec } from "./ports.ts";
import { type CoreToolGroupId, groupOf } from "./tool-groups.ts";

/** A tool the core itself provides (memory, help); its input is a Zod schema, like a module's */
export interface CoreTool<Input extends z.ZodType = z.ZodType> {
  name: string;
  description: string;
  /** see ToolSpec.label */
  label: ToolLabel;
  /** what one call is about, put after the label; without it the most telling text of the input */
  about?(input: z.output<Input>, context: ToolCallContext): string | null | Promise<string | null>;
  kind: Extract<AgentToolKind, "read" | "write" | "destructive">;
  reversible?: boolean;
  /** see ToolSpec.reportsBack */
  reportsBack?: boolean;
  /** see ToolSpec.keepsCard */
  keepsCard?: boolean;
  /** see ToolSpec.alwaysAsks */
  alwaysAsks?: boolean;
  /** see ToolSpec.sharesWrite */
  sharesWrite?: boolean;
  /** see ToolSpec.ownWordsDecide */
  ownWordsDecide?: boolean;
  /** see ToolSpec.bringsContent */
  bringsContent?: boolean;
  /** see ToolSpec.group */
  group?: string;
  input: Input;
  run(input: z.output<Input>, context: ToolCallContext): Promise<unknown>;
  preview?(input: z.output<Input>, context: ToolCallContext): Promise<AgentPreview>;
  undo?(input: z.output<Input>, context: ToolCallContext, output: unknown): Promise<unknown>;
}

export function defineCoreTool<Input extends z.ZodType>(tool: CoreTool<Input>): CoreTool<Input> {
  if (tool.reversible && (tool.kind !== "write" || !tool.undo)) {
    throw new Error(`Core tool ${tool.name}: reversible needs a write with an undo`);
  }
  if (
    (tool.kind === "destructive" || (tool.kind === "write" && !tool.reversible)) &&
    !tool.preview
  ) {
    throw new Error(
      `Core tool ${tool.name} needs a preview, the confirmation card is built from it`,
    );
  }
  return tool;
}

/** Tools that are loaded together, only when a run needs them (ADR-0069) */
export const grouped = (group: CoreToolGroupId, tools: readonly CoreTool[]): CoreTool[] =>
  tools.map((tool) => ({ ...tool, group }));

const specOf = (tool: CoreTool): ToolSpec => ({
  name: tool.name,
  description: tool.description,
  label: tool.label,
  kind: tool.kind,
  reversible: tool.reversible === true,
  ...(tool.reportsBack && { reportsBack: true }),
  ...(tool.keepsCard && { keepsCard: true }),
  ...(tool.alwaysAsks && { alwaysAsks: true }),
  ...(tool.sharesWrite && { sharesWrite: true }),
  ...(tool.ownWordsDecide && { ownWordsDecide: true }),
  ...(tool.bringsContent && { bringsContent: true }),
  ...(tool.group !== undefined && { group: tool.group }),
  inputSchema: z.toJSONSchema(tool.input),
});

/** Core tools as a ToolHost; the input is parsed here so a bad call is a clear error for the model */
export function coreToolHost(
  tools: readonly CoreTool[],
  skills: ReadonlyArray<{ slug: string; text: string }> = [],
): ToolHost {
  const byName = new Map(tools.map((tool) => [tool.name, tool]));
  const need = (name: string): CoreTool => {
    const tool = byName.get(name);
    if (!tool) throw new Error(`Unknown tool ${name}`);
    return tool;
  };
  return {
    ...(skills.length > 0 && { skills: () => [...skills] }),
    list: () => tools.map(specOf),
    find: (name) => {
      const tool = byName.get(name);
      return tool ? specOf(tool) : undefined;
    },
    run: (name, input, context) => {
      const tool = need(name);
      return tool.run(tool.input.parse(input), context);
    },
    summary: async (name, input, context) => {
      const tool = need(name);
      if (!tool.about) return null;
      return callLine(
        tool.label,
        context.locale,
        await tool.about(tool.input.parse(input), context),
      );
    },
    preview: async (name, input, context) => {
      const tool = need(name);
      const parsed = tool.input.parse(input);
      return tool.preview ? tool.preview(parsed, context) : null;
    },
    undo: (name, input, context, output) => {
      const tool = need(name);
      if (!tool.undo) throw new Error(`Tool ${name} cannot be undone`);
      return tool.undo(tool.input.parse(input), context, output);
    },
  };
}

/** Several hosts as one; the first that knows a name answers for it */
export function compositeToolHost(hosts: readonly ToolHost[]): ToolHost {
  const owner = (name: string): ToolHost => {
    const host = hosts.find((candidate) => candidate.find(name));
    if (!host) throw new Error(`Unknown tool ${name}`);
    return host;
  };
  return {
    list: () => hosts.flatMap((host) => host.list()),
    find: (name) => hosts.map((host) => host.find(name)).find((spec) => spec !== undefined),
    run: (name, input, context) => owner(name).run(name, input, context),
    summary: async (name, input, context) =>
      (await owner(name).summary?.(name, input, context)) ?? null,
    preview: (name, input, context) => owner(name).preview(name, input, context),
    undo: (name, input, context, output) => owner(name).undo(name, input, context, output),
    skills: () => hosts.flatMap((host) => host.skills?.() ?? []),
    groups: () => hosts.flatMap((host) => host.groups?.() ?? []),
  };
}

/** A view of a host with only the tools that pass: how "memory" and "clean" chats get fewer tools */
export function filterToolHost(host: ToolHost, allow: (spec: ToolSpec) => boolean): ToolHost {
  return {
    list: () => host.list().filter(allow),
    find: (name) => {
      const spec = host.find(name);
      return spec && allow(spec) ? spec : undefined;
    },
    run: (name, input, context) => {
      const spec = host.find(name);
      if (!spec || !allow(spec)) throw new Error(`Unknown tool ${name}`);
      return host.run(name, input, context);
    },
    summary: async (name, input, context) => (await host.summary?.(name, input, context)) ?? null,
    preview: (name, input, context) => host.preview(name, input, context),
    undo: (name, input, context, output) => host.undo(name, input, context, output),
    // a guide for tools the chat cannot call would only confuse the model
    skills: () => {
      const slugs = new Set(host.list().filter(allow).map(groupOf));
      return (host.skills?.() ?? []).filter((skill) => slugs.has(skill.slug));
    },
    groups: () => host.groups?.() ?? [],
  };
}
