import { AsyncLocalStorage } from "node:async_hooks";
import { type ModuleBackend, type ModuleCtx, PermissionsSchema } from "@mosaic/sdk";
import { Kysely, PostgresDialect } from "kysely";
import { Pool } from "pg";
import { remoteArtifacts } from "./artifact-calls.ts";
import { bindRunners } from "./ctx/bound-runners.ts";
import { userScopedPool } from "./rls/scoped-pool.ts";
import type { CoreLink } from "./capabilities.ts";
import type { ModuleGrants } from "./grants.ts";
import { ctxAi } from "./ctx/ai.ts";
import { ctxAttachments } from "./ctx/attachments.ts";
import { localArtifacts } from "./ctx/local-artifacts.ts";
import { ctxCalendar } from "./ctx/calendar.ts";
import { callRunners } from "./ctx/call-runners.ts";
import { collectRunners } from "./ctx/collect-runners.ts";
import { coreCalls } from "./ctx/core-calls.ts";
import { describeModule } from "./ctx/describe.ts";
import { ctxDrafts } from "./ctx/drafts.ts";
import { entityRunners } from "./ctx/entity-runners.ts";
import type { CtxEnv } from "./ctx/env.ts";
import { ctxEvents } from "./ctx/events.ts";
import { moduleLogger } from "./ctx/logger.ts";
import type { ModuleRuntime } from "./ctx/module-runtime.ts";
import type { CtxOptions } from "./ctx/options.ts";
import { registrars } from "./ctx/registrars.ts";
import { createRegistrations } from "./ctx/registrations.ts";
import { shareRunners } from "./ctx/share-runners.ts";
import { ctxShares } from "./ctx/shares.ts";
import { toolRunners } from "./ctx/tool-runners.ts";
import { ctxVault } from "./ctx/vault.ts";
import { createProviderHooks } from "./host/provider-hooks.ts";

const grantsOfNone = (options: CtxOptions): ModuleGrants => ({
  id: options.id,
  slug: options.slug,
  permissions: PermissionsSchema.parse(undefined),
  exports: [],
  publishes: [],
  dependencies: {},
  settings: [],
  shares: [],
});

/** Builds `ctx` and collects what the module registers; the same code runs in-process and in a host */
function createModuleRuntime(options: CtxOptions): ModuleRuntime {
  const registered = createRegistrations();
  const providerHooks = createProviderHooks(registered.hostProviders);
  // set around a run, so a model call inside it is accounted and limited as that automation's
  const runningAutomation = new AsyncLocalStorage<string>();
  const pool = new Pool({ connectionString: options.databaseUrl, max: 4 });
  const kysely = new Kysely<unknown>({
    dialect: new PostgresDialect({ pool: userScopedPool(pool) }),
  });
  const link: CoreLink = options.link ?? {
    call: () => Promise.reject(new Error(`${options.slug}: this module has no link to the core`)),
  };
  const env: CtxEnv = {
    options,
    grants: options.grants ?? grantsOfNone(options),
    call: (method, params) => link.call(method, params),
    registered,
  };

  const ctx: ModuleCtx = {
    id: options.id,
    slug: options.slug,
    version: options.version,
    process: options.process,
    logger: options.logger ?? moduleLogger(options.slug, options.link),
    db<Database>(): Kysely<Database> {
      // the module names its own table types; Kysely<unknown> cannot be narrowed to them without an assertion
      // oxlint-disable-next-line typescript/consistent-type-assertions
      return kysely as Kysely<Database>;
    },
    ai: ctxAi(env, () => runningAutomation.getStore()),
    ...coreCalls(env.call),
    vault: ctxVault(env.call),
    shares: ctxShares(env, pool),
    attachments: ctxAttachments(env.call),
    ...registrars(env),
    events: ctxEvents(env),
    drafts: ctxDrafts(env),
    calendar: ctxCalendar(env),
    // a host has no library of its own: its calls go to the core, which wants the owner's grant (ADR-0039)
    artifacts: options.process === "host" ? remoteArtifacts(env.call) : localArtifacts(options),
  };

  return bindRunners({
    ctx,
    providers: providerHooks,
    describe: () => describeModule(registered),
    ...callRunners(options, registered, runningAutomation),
    ...collectRunners(registered, ctx.logger),
    ...entityRunners(registered, kysely, ctx),
    ...toolRunners(env),
    ...shareRunners(registered),
    close: async () => {
      // the module's providers go with it: a connection of that kind then answers "module is not active"
      for (const dispose of registered.disposers.splice(0)) dispose();
      providerHooks.close();
      await kysely.destroy();
    },
  });
}

/** Loads the backend bundle and runs `activate`; returns the runtime with the module's registrations */
export async function activateBackend(
  entryPath: string,
  options: CtxOptions,
): Promise<{ runtime: ModuleRuntime; backend: ModuleBackend }> {
  const loaded: { default?: ModuleBackend } = await import(entryPath);
  const backend = loaded.default;
  if (!backend || typeof backend.activate !== "function") {
    throw new Error(`${entryPath} must default-export defineBackend({ activate })`);
  }
  const runtime = createModuleRuntime(options);
  try {
    await backend.activate(runtime.ctx);
  } catch (error: unknown) {
    await runtime.close();
    throw new Error(`Activation of ${options.slug} failed`, { cause: error });
  }
  return { runtime, backend };
}
