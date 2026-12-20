import type { Database, SecretBox } from "@mosaic/core";
import type { McpCheckJob } from "./checks.ts";
import type { Fetch } from "./fetching.ts";
import type { McpPool } from "./mcp-pool.ts";
import type { McpRegistry } from "./registry.ts";

export interface McpServersDeps {
  prisma: Database;
  secrets: SecretBox;
  /** the guarded fetch: every request to a server and to its sign-in goes through it */
  fetch: Fetch;
  checkAddress(url: string): Promise<{ ok: true } | { ok: false; error: string }>;
  registry: McpRegistry;
  pool: McpPool;
  /** hands a check to the worker */
  enqueueCheck(job: McpCheckJob): Promise<void>;
  dataDir: string;
  /** where the owner opens the hub: the OAuth of a server comes back there */
  publicUrl?: string | undefined;
  /** for accounts other than the administrator: nothing runs on this machine (ADR-0077) */
  remoteOnly?: boolean | undefined;
  /** where the sign-in of a server returns; left out: the route of the administrator */
  callbackPath?: string | undefined;
}
