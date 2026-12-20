import { callLine, clipLine } from "@mosaic/sdk";
import { z } from "zod";
import type { ToolCallContext, ToolHost, ToolSpec } from "./ports.ts";
import { redactSecrets } from "./redact.ts";

const TITLE_CHARS = 160;

// most telling first, ids and flags say nothing to the owner
const TELLING = ["title", "text", "name", "query", "question", "path", "url", "goal"] as const;

const Fields = z.record(z.string(), z.unknown());

function aboutOf(input: unknown): string | null {
  const fields = Fields.safeParse(input);
  if (!fields.success) return null;
  for (const key of TELLING) {
    const value = fields.data[key];
    if (typeof value === "string" && value.trim() !== "") return value;
  }
  return null;
}

/** never the technical name or raw JSON, this is what the owner reads */
export async function titleOfCall(
  tools: Pick<ToolHost, "summary">,
  spec: Pick<ToolSpec, "name" | "label">,
  input: unknown,
  context: ToolCallContext,
  secrets: readonly string[] = [],
): Promise<string> {
  // a summary that fails, on a record that is gone or a broken input, costs the detail and never the call
  const own = await tools.summary?.(spec.name, input, context).catch(() => null);
  const line = own?.trim() ? own : callLine(spec.label, context.locale, aboutOf(input));
  return clipLine(redactSecrets(line, secrets), TITLE_CHARS);
}
