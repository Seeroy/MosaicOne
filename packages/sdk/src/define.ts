import type { z } from "zod";
import type { ModuleCtx } from "./ctx.ts";
import type { ToolDefinition } from "./tool.ts";

export interface ModuleBackend {
  activate(ctx: ModuleCtx): Promise<void> | void;
  deactivate?(): Promise<void> | void;
}

export const defineBackend = (backend: ModuleBackend): ModuleBackend => backend;

export function defineTool<Input extends z.ZodType>(
  definition: ToolDefinition<Input>,
): ToolDefinition<Input> {
  if (!/^[a-z][a-z0-9-]*\.[a-z][A-Za-z0-9_]*$/.test(definition.name)) {
    throw new Error(`Tool name ${definition.name} must look like "<slug>.<verb>"`);
  }
  if (definition.label.ru.trim() === "" || definition.label.en.trim() === "") {
    throw new Error(`Tool ${definition.name} needs a label in ru and en`);
  }
  if (definition.kind !== "write" && definition.reversible) {
    throw new Error(`Tool ${definition.name}: only a write tool can be reversible`);
  }
  if (definition.kind !== "read" && definition.lookup) {
    throw new Error(`Tool ${definition.name}: only a read tool can be a lookup`);
  }
  if (definition.reversible && !definition.undo) {
    throw new Error(`Tool ${definition.name} is reversible but has no undo`);
  }
  if (definition.kind === "write" && !definition.reversible && !definition.preview) {
    throw new Error(
      `Tool ${definition.name} is a write without a preview, the confirmation card cannot be built`,
    );
  }
  return definition;
}
