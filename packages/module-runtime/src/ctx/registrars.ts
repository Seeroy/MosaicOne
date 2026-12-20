import { parseCron } from "@mosaic/scheduler";
import { AskDeclarationsSchema, type ModuleCtx } from "@mosaic/sdk";
import { PermissionDenied } from "../permission-denied.ts";
import type { CtxEnv } from "./env.ts";
import { ctxFetch } from "./outbound.ts";
import { once } from "./registrations.ts";
import { storeEntity } from "./stored-entity.ts";

type Registrars =
  | "exports"
  | "entities"
  | "views"
  | "automations"
  | "commands"
  | "search"
  | "knowledge"
  | "links"
  | "tools"
  | "http"
  | "brief"
  | "counter"
  | "asks"
  | "export";

/** The parts of `ctx` a module registers its contributions with */
export function registrars({
  options,
  grants,
  call,
  registered,
}: CtxEnv): Pick<ModuleCtx, Registrars> {
  return {
    exports: {
      register(handlers) {
        for (const [name, handler] of Object.entries(handlers)) {
          if (!grants.exports.includes(name)) {
            throw new Error(`${options.slug} exports ${name} but the manifest does not list it`);
          }
          once(registered.exported, "Export", name, handler);
        }
      },
    },
    entities: {
      register(entity) {
        for (const type of Object.values(entity.events ?? {})) {
          if (!grants.publishes.includes(type)) {
            throw new Error(`Entity ${entity.name} publishes ${type}, add it to events.publishes`);
          }
        }
        once(registered.entities, "Entity", entity.name, storeEntity(entity));
      },
    },
    views: {
      register(definitions) {
        for (const view of definitions) {
          if (!view.id.startsWith(`${options.slug}.`)) {
            throw new Error(`View ${view.id} must be prefixed with ${options.slug}.`);
          }
          once(registered.views, "View", view.id, view);
        }
      },
    },
    automations: {
      register(automation) {
        if ("cron" in automation.trigger) parseCron(automation.trigger.cron);
        if (automation.usesAi && !grants.permissions.ai) {
          throw new PermissionDenied(
            `${options.slug}: automation ${automation.key} uses AI but the manifest has no permissions.ai`,
          );
        }
        once(registered.automations, "Automation", automation.key, automation);
      },
    },
    commands: {
      register(command) {
        if (!/^[a-z][a-z0-9]{0,30}$/.test(command.name))
          throw new Error(`Command ${command.name} must be lowercase letters and digits`);
        once(registered.commands, "Command", command.name, command);
      },
    },
    search: {
      register(provider) {
        once(registered.searchProviders, "Search provider", provider.id, provider);
      },
    },
    links: {
      register(kind) {
        once(registered.linkables, "Linkable kind", kind.entity, kind);
      },
    },
    knowledge: {
      register(provider) {
        once(registered.knowledgeProviders, "Knowledge provider", provider.id, provider);
      },
    },
    tools: {
      register(definitions) {
        for (const definition of definitions) {
          if (!definition.name.startsWith(`${options.slug}.`)) {
            throw new Error(`Tool ${definition.name} must be prefixed with ${options.slug}.`);
          }
          if (registered.tools.has(definition.name))
            throw new Error(`Tool ${definition.name} is registered twice`);
          registered.tools.set(definition.name, definition);
        }
      },
    },
    http: {
      routes(definitions) {
        registered.routes.push(...definitions);
      },
      fetch: ctxFetch(call),
    },
    brief: {
      register(provider) {
        registered.briefProviders.push(provider);
      },
      async scheduled(userId, edition) {
        return (await call("brief.scheduled", { userId, edition })) === true;
      },
    },
    counter: {
      register(provider, target) {
        registered.counters.push({ section: target?.section, provider });
      },
    },
    asks: {
      register(declarations) {
        const parsed = AskDeclarationsSchema.parse(declarations);
        for (const intake of parsed.intakes)
          once(registered.asks.intakes, "Intake", intake.id, intake);
        for (const offer of parsed.followUps)
          once(registered.asks.followUps, "Follow-up", offer.id, offer);
        for (const field of parsed.missing)
          once(registered.asks.missing, "Missing field", field.id, field);
      },
      expect(provider) {
        once(registered.asks.expectations, "Expectation provider", "day", provider);
      },
    },
    export: {
      register(provider) {
        once(registered.dataExports, "Data export", "data", provider);
      },
    },
  };
}
