import { type Database, isActiveAccount, recordAudit, runAsUser } from "@mosaic/core";
import {
  type Extensions,
  MCP_CHECK_QUEUE,
  McpCheckJobSchema,
  type ServerView,
} from "@mosaic/extensions";
import { Worker } from "bullmq";

export interface McpCheckDeps {
  extensions: Pick<Extensions, "serversFor">;
  prisma: Database;
  redisUrl: string;
  log(message: string): void;
}

const outcomeOf = (deps: McpCheckDeps, userId: string, view: ServerView): Promise<void> =>
  recordAudit(deps.prisma, {
    userId,
    action: "extensions.mcp.checked",
    category: "extensions",
    source: "system",
    actor: "system",
    resourceType: "mcp_server",
    resourceId: view.id,
    resourceName: view.title,
    details: { status: view.status, tools: view.tools.length },
    result: view.status === "error" ? "failed" : "success",
  });

/** one queued check; a blocked or deleted account connects to nothing */
export async function processMcpCheck(
  deps: McpCheckDeps,
  data: unknown,
  active: (userId: string) => Promise<boolean> = (userId) => isActiveAccount(deps.prisma, userId),
): Promise<void> {
  const { userId, serverId, checkId } = McpCheckJobSchema.parse(data);
  if (!(await active(userId))) return;
  await runAsUser(userId, { type: "system" }, async () => {
    // the right is read now: one taken back since the check was asked for connects to nothing
    const servers = await deps.extensions.serversFor(userId);
    const view = await servers?.runCheck(serverId, checkId);
    if (view) await outcomeOf(deps, userId, view);
  });
}

/** Connects to the servers the owner or the agent asked to check; a first start may take minutes */
export function startMcpChecks(deps: McpCheckDeps): Worker {
  const worker = new Worker(MCP_CHECK_QUEUE, (job) => processMcpCheck(deps, job.data), {
    connection: { url: deps.redisUrl },
    concurrency: 2,
  });
  worker.on("failed", (job, error) => deps.log(`check ${job?.id} failed: ${error.message}`));
  return worker;
}
