import { filterToolHost } from "./core-tools.ts";
import type { ToolHost } from "./ports.ts";

/** The tools that search and read the web (ADR-0014) */
export type AgentMode = "hub" | "memory" | "clean";

export const WEB_TOOL_NAMES: ReadonlySet<string> = new Set([
  "web_search",
  "source_search",
  "feed_read",
  "web_fetch",
]);

/** memory and web only, nothing that touches module data */
const MEMORY_TOOL_NAMES: ReadonlySet<string> = new Set([
  ...WEB_TOOL_NAMES,
  "memory_list",
  "memory_read",
  "memory_search",
  "memory_write",
  "memory_create",
  "memory_delete",
  "update_plan",
  "ask_user",
  "artifact_create",
  "artifact_update",
  "artifact_read",
  "artifact_search",
  "artifact_edit",
  "artifact_delete",
  "read_attachment",
  "generate_image",
]);

/** The tools of a conversation by its mode */
export function toolsForMode(host: ToolHost, mode: AgentMode, webSearch: boolean): ToolHost {
  switch (mode) {
    case "hub":
      return host;
    case "memory":
      return filterToolHost(host, (spec) => MEMORY_TOOL_NAMES.has(spec.name));
    case "clean":
      return filterToolHost(host, (spec) => webSearch && WEB_TOOL_NAMES.has(spec.name));
    default:
      return mode satisfies never;
  }
}
