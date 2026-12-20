/** The tools of connected servers as one ToolHost of the agent */
import {
  type AgentPreview,
  redactSecrets,
  nameKeywords,
  oneLine,
  type ToolGroup,
  type ToolHost,
  type ToolSpec,
  truncateOutput,
} from "@mosaic/agent";
import { z } from "zod";
import type { McpAnswer } from "./mcp-client.ts";
import { McpFailure } from "./mcp-client.ts";
import type { CachedTool } from "./mcp-names.ts";
import { type ServerRow, toolsOf } from "./server-view.ts";
import type { McpServers } from "./servers.ts";

const MAX_ANSWER_CHARS = 10_000;
const MAX_PREVIEW_CHARS = 2000;

const Arguments = z.record(z.string(), z.unknown());

const LABELS = {
  ru: { server: "MCP-сервер", tool: "Инструмент", input: "Что передаётся" },
  en: { server: "MCP server", tool: "Tool", input: "What is sent" },
} as const;

interface Entry {
  row: ServerRow;
  tool: CachedTool;
}

/** A server names its tools in its own words, so they are only made readable and put after its title */
function labelOf({ row, tool }: Entry): ToolSpec["label"] {
  const line = `${row.title}: ${tool.name.replaceAll(/[_-]+/g, " ")}`;
  return { ru: line, en: line };
}

const groupId = (row: ServerRow): string => `mcp_${row.key}`;

function groupOf(row: ServerRow, tools: readonly CachedTool[]): ToolGroup {
  const names = tools.map((tool) => tool.name).join(", ");
  return {
    id: groupId(row),
    title: { ru: row.title, en: row.title },
    summary: oneLine(`MCP server ${row.title}: ${names}`),
    keywords: nameKeywords(row.title, row.key),
  };
}

const specOf = ({ row, tool }: Entry): ToolSpec => ({
  name: tool.exposed,
  group: groupId(row),
  label: labelOf({ row, tool }),
  description: `[MCP server ${row.title}] ${tool.description}`,
  kind: tool.kind,
  reversible: false,
  // the one exception to "only reversible writes skip the card": the owner switched asking off for this server
  ...(tool.kind === "write" && !row.askBeforeWrite && { unconfirmed: true }),
  ...(tool.kind !== "read" && { reportsBack: true }),
  // a mailbox or a tracker answers with what other people wrote
  ...(tool.kind === "read" && { bringsContent: true }),
  inputSchema: tool.inputSchema,
});

export function mcpToolHost(servers: McpServers, rows: readonly ServerRow[]): ToolHost {
  const ready = rows.filter((row) => row.enabled && row.status === "ready");
  const entries = new Map(
    ready.flatMap((row) => toolsOf(row).map((tool) => [tool.exposed, { row, tool }] as const)),
  );
  const need = (name: string): Entry => {
    const entry = entries.get(name);
    if (!entry) throw new Error(`Unknown tool ${name}`);
    return entry;
  };
  return {
    list: () => [...entries.values()].map(specOf),
    groups: () => ready.map((row) => groupOf(row, toolsOf(row))),
    find: (name) => {
      const entry = entries.get(name);
      return entry && specOf(entry);
    },
    run: async (name, input) => {
      const { row, tool } = need(name);
      const args = Arguments.parse(input);
      const secrets = servers.secretsOf(row);
      const clean = (text: string): string =>
        truncateOutput(redactSecrets(text, secrets), MAX_ANSWER_CHARS);
      let answer: McpAnswer;
      try {
        answer = await servers.call(row, tool.name, args);
      } catch (error: unknown) {
        if (!(error instanceof McpFailure)) throw error;
        throw new Error(`${row.title} did not answer: ${clean(error.message)}`, { cause: error });
      }
      const text =
        answer.text !== "" || answer.structured === undefined
          ? answer.text
          : JSON.stringify(answer.structured);
      if (answer.failed) throw new Error(clean(text));
      return { server: row.title, result: clean(text) };
    },
    preview: async (name, input, context): Promise<AgentPreview> => {
      const { row, tool } = need(name);
      const labels = context.locale === "en" ? LABELS.en : LABELS.ru;
      return {
        kind: "properties",
        rows: [
          { label: labels.server, value: row.title },
          { label: labels.tool, value: tool.name },
          {
            label: labels.input,
            value: JSON.stringify(Arguments.parse(input)).slice(0, MAX_PREVIEW_CHARS),
          },
        ],
      };
    },
    undo: async (name) => {
      throw new Error(`${name} cannot be undone`);
    },
  };
}
