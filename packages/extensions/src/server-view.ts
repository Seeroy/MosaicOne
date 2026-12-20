import type { McpServer } from "@mosaic/db";
import { z } from "zod";
import { CHECK_STALL_MS } from "./checks.ts";
import { ExtensionErrors } from "./errors.ts";
import { type ServerField, ServerFieldSchema, type Values } from "./fields.ts";
import { type CachedTool, CachedToolSchema } from "./mcp-names.ts";
import { commandLine } from "./server-plan.ts";

export type ServerRow = McpServer;
export type ServerStatus = ServerRow["status"];

interface ServerFieldView {
  name: string;
  description: string;
  required: boolean;
  secret: boolean;
  target: ServerField["target"];
  filled: boolean;
  /** what was filled in, only for a field that is not a secret */
  value: string | null;
}

export interface ServerView {
  id: string;
  key: string;
  title: string;
  description: string;
  transport: "http" | "sse" | "stdio";
  /** the address, or the command line of a local server */
  address: string;
  registryName: string | null;
  version: string | null;
  enabled: boolean;
  askBeforeWrite: boolean;
  status: ServerStatus;
  lastError: string | null;
  checkedAt: Date | null;
  /** a check waits or runs in the worker; the status is still the one of the check before */
  checking: boolean;
  /** what the hub itself could not do, as a catalog code */
  problem: ServerProblem | null;
  /** signed in through the server's OAuth */
  authorized: boolean;
  fields: ServerFieldView[];
  tools: Array<{ name: string; exposed: string; description: string; kind: CachedTool["kind"] }>;
}

const ProblemSchema = z.object({
  code: z.string(),
  params: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional(),
});
export type ServerProblem = z.output<typeof ProblemSchema>;

function checkState(
  row: Pick<ServerRow, "checkId" | "checkQueuedAt" | "problem">,
): Pick<ServerView, "checking" | "problem"> {
  if (row.checkId === null) {
    return {
      checking: false,
      problem: row.problem === null ? null : ProblemSchema.parse(row.problem),
    };
  }
  const waited = Date.now() - (row.checkQueuedAt?.getTime() ?? 0);
  return waited < CHECK_STALL_MS
    ? { checking: true, problem: null }
    : { checking: false, problem: { code: ExtensionErrors.MCP_CHECK_STALLED } };
}

export const toolsOf = (row: Pick<ServerRow, "tools">): CachedTool[] =>
  z.array(CachedToolSchema).parse(row.tools);

export const fieldsOf = (row: Pick<ServerRow, "fields">): ServerField[] =>
  z.array(ServerFieldSchema).parse(row.fields);

export function serverView(row: ServerRow, values: Values, authorized: boolean): ServerView {
  return {
    id: row.id,
    key: row.key,
    title: row.title,
    description: row.description,
    transport: row.transport,
    address:
      row.transport === "stdio" ? commandLine([row.command ?? "", ...row.args]) : (row.url ?? ""),
    registryName: row.registryName,
    version: row.version,
    enabled: row.enabled,
    askBeforeWrite: row.askBeforeWrite,
    status: row.status,
    lastError: row.lastError,
    checkedAt: row.checkedAt,
    ...checkState(row),
    authorized,
    fields: fieldsOf(row).map(({ name, description, required, secret, target }) => ({
      name,
      description,
      required,
      secret,
      target,
      filled: values[name] !== undefined,
      value: secret ? null : (values[name] ?? null),
    })),
    tools: toolsOf(row).map(({ name, exposed, description, kind }) => ({
      name,
      exposed,
      description,
      kind,
    })),
  };
}
