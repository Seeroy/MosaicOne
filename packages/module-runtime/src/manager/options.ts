import type { ModuleAi } from "@mosaic/agent/module-ai";
import type { Database } from "@mosaic/core";
import type { ProcessName } from "@mosaic/sdk";
import type { AttachmentsSink } from "../attachments/attachments-sink.ts";
import type { ArtifactsSink, ProviderSink, SchedulerSink } from "../ctx/options.ts";
import type { CoreServices } from "../gateway-services.ts";
import type { ModuleAccess } from "./access.ts";

export interface ManagerOptions {
  /** where module-contributed AI providers register; absent means modules cannot add any */
  providers?: ProviderSink;
  /** needs `permissions.scheduler`, absent means `ctx.scheduler` is unavailable */
  schedules?: SchedulerSink;
  /** what `ctx.ai.complete` does for modules with `permissions.ai`; absent means it is unavailable */
  ai?: ModuleAi;
  /** what `ctx.artifacts` does for modules that asked for `permissions.artifacts` */
  artifactLibrary?: ArtifactsSink;
  /** the chat files of tool runs, absent means modules get none */
  attachments?: AttachmentsSink;
  /** what the rest of `ctx` calls, absent means modules have no link to the core */
  core?: CoreServices;
  /** told when a supervised host of an isolated module dies */
  onHostCrash?: (crash: { slug: string; exitCode: number | null }) => void;
  prisma: Pick<Database, "modulePackage" | "shareGrant" | "user">;
  /** who each package works for; the hub always gives it, absent: everybody */
  access?: ModuleAccess;
  dataDir: string;
  /** admin connection string, module role credentials are derived from it */
  databaseUrl: string;
  secret: string;
  /** which process embeds this manager */
  process: Extract<ProcessName, "api" | "worker">;
  /** the worker spawns and supervises hosts; the api only attaches to their sockets */
  hosts: { mode: "spawn" | "attach"; socketDir: string; hostScript: string };
}
