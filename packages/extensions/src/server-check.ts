/** The connection check of a server: its tools, or what went wrong in words safe to show */
import { AppError } from "@mosaic/core";
import { ExtensionErrors } from "./errors.ts";
import { connectMcp, McpFailure } from "./mcp-client.ts";
import { type CachedTool, cachedTools } from "./mcp-names.ts";
import { launchSpec, safeError } from "./server-connection.ts";
import type { McpServersDeps } from "./server-deps.ts";
import type { ServerProblem, ServerRow, ServerStatus } from "./server-view.ts";

export interface CheckOutcome {
  status: ServerStatus;
  lastError: string | null;
  problem?: ServerProblem;
  tools?: CachedTool[];
}

export async function examine(deps: McpServersDeps, row: ServerRow): Promise<CheckOutcome> {
  const hidden = (message: string): string => safeError(deps, row, message);
  try {
    const connection = await connectMcp(launchSpec(deps, row), deps.fetch);
    try {
      return {
        status: "ready",
        lastError: null,
        tools: cachedTools(row.key, await connection.listTools()),
      };
    } finally {
      await connection.close().catch(() => undefined);
    }
  } catch (error: unknown) {
    if (error instanceof McpFailure) {
      return {
        status: error.authRequired && row.transport !== "stdio" ? "needs_auth" : "error",
        lastError: hidden(error.message),
      };
    }
    // nobody waits for this job, so whatever else went wrong has to end up on the card too
    const known = error instanceof AppError ? error : undefined;
    return {
      status: "error",
      lastError: hidden(error instanceof Error ? error.message : String(error)),
      problem: {
        code: known?.code ?? ExtensionErrors.MCP_CHECK_FAILED,
        ...(known?.params && { params: known.params }),
      },
    };
  }
}
