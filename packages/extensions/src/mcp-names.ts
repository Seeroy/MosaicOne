/** How the tools of a server are named, described and gated among the agent's own */
import { z } from "zod";
import type { McpTool } from "./mcp-client.ts";

/** The shortest limit of the model providers */
const MAX_NAME = 64;
const MAX_KEY = 16;
const MAX_TOOLS = 64;
const MAX_DESCRIPTION = 1000;
const MAX_SCHEMA_CHARS = 8000;
const PREFIX = "mcp_";

export const McpToolKindSchema = z.enum(["read", "write", "destructive"]);

export const CachedToolSchema = z.object({
  /** the name on the server */
  name: z.string(),
  /** the name the model calls */
  exposed: z.string(),
  description: z.string(),
  kind: McpToolKindSchema,
  inputSchema: z.record(z.string(), z.unknown()),
});
export type CachedTool = z.output<typeof CachedToolSchema>;

const shortHash = (text: string): string =>
  new Bun.CryptoHasher("sha256").update(text).digest("hex").slice(0, 6);

/** A key for a new server: short, made of the last word of its name, not taken yet */
export function serverKey(name: string, taken: ReadonlySet<string>): string {
  const last = name.split("/").findLast((part) => part !== "") ?? "";
  const base =
    last
      .toLowerCase()
      .replaceAll(/[^a-z0-9]+/g, "-")
      .replaceAll(/^-+|-+$/g, "")
      .slice(0, MAX_KEY)
      .replace(/-+$/, "") || "server";
  let key = base;
  for (let number = 2; taken.has(key); number += 1) {
    const suffix = `-${number}`;
    key = `${base.slice(0, MAX_KEY - suffix.length)}${suffix}`;
  }
  return key;
}

/** `mcp_<key>_<tool>`, cut with a hash of the real name when it is too long or already used */
export function exposedName(key: string, tool: string, taken: ReadonlySet<string>): string {
  const full = `${PREFIX}${key}_${tool.replaceAll(/[^A-Za-z0-9_-]/g, "_")}`;
  if (full.length <= MAX_NAME && !taken.has(full)) return full;
  return `${full.slice(0, MAX_NAME - 7)}_${shortHash(tool)}`;
}

/** The server's own claims decide the policy; what claims nothing is a write (ADR-0030) */
export function kindOf(annotations: McpTool["annotations"]): CachedTool["kind"] {
  if (annotations?.destructiveHint === true) return "destructive";
  return annotations?.readOnlyHint === true ? "read" : "write";
}

export function cachedTools(key: string, tools: readonly McpTool[]): CachedTool[] {
  const taken = new Set<string>();
  return tools.slice(0, MAX_TOOLS).map((tool) => {
    const exposed = exposedName(key, tool.name, taken);
    taken.add(exposed);
    const fits = JSON.stringify(tool.inputSchema).length <= MAX_SCHEMA_CHARS;
    return {
      name: tool.name,
      exposed,
      description: (tool.description ?? tool.title ?? tool.name).slice(0, MAX_DESCRIPTION),
      kind: kindOf(tool.annotations),
      // a huge schema would eat the context of every request; the server still checks the arguments
      inputSchema: fits ? { ...tool.inputSchema } : { type: "object" },
    };
  });
}
