import type { ChatCompletionTool } from "openai/resources/chat/completions";
import { portableObjectSchema } from "../portable-schema.ts";
import type { ToolSpec } from "../ports.ts";

/** The model sees `ping__echo`: OpenAI-style names cannot hold a dot, ours are `<slug>.<verb>` */
export const toModelName = (name: string): string => name.replace(".", "__");

export function toolDefinitions(specs: readonly ToolSpec[]): {
  defs: ChatCompletionTool[];
  byModelName: Map<string, ToolSpec>;
} {
  const byModelName = new Map<string, ToolSpec>();
  const defs = specs.map((spec): ChatCompletionTool => {
    const modelName = toModelName(spec.name);
    if (byModelName.has(modelName)) throw new Error(`Two tools map to the model name ${modelName}`);
    byModelName.set(modelName, spec);
    return {
      type: "function",
      function: {
        name: modelName,
        description: spec.description,
        parameters: portableObjectSchema(spec.inputSchema),
      },
    };
  });
  return { defs, byModelName };
}
