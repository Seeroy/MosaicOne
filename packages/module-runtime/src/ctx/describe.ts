import { z } from "zod";
import { describeProvider } from "../host/provider-hooks.ts";
import type { ModuleDescription } from "../instance.ts";
import type { Registrations } from "./registrations.ts";

/** The registrations without their functions: what the core learns about a module, wherever it runs */
export function describeModule(registered: Registrations): ModuleDescription {
  return {
    providers: [...registered.hostProviders.values()].map(describeProvider),
    tools: [...registered.tools.values()].map((tool) => ({
      name: tool.name,
      description: tool.description,
      label: { ru: tool.label.ru, en: tool.label.en },
      kind: tool.kind,
      reversible: tool.reversible === true,
      lookup: tool.kind === "read" && tool.lookup === true,
      sharesWrite: tool.sharedTarget !== undefined,
      inputSchema: z.toJSONSchema(tool.input),
    })),
    routes: registered.routes.map((route) => ({
      method: route.method,
      path: route.path,
      records: route.records ?? null,
    })),
    entities: [...registered.entities.values()].map((entity) => ({
      name: entity.name,
      title: entity.title,
      card: entity.card ?? null,
      events: {
        created: entity.events?.created ?? null,
        updated: entity.events?.updated ?? null,
      },
      // the input side: what a form fills, with defaults left optional
      schema: z.toJSONSchema(entity.schema, { io: "input", unrepresentable: "any" }),
      evaluates: entity.evaluate !== undefined,
      recordedAs: entity.recordedAs ?? null,
    })),
    views: [...registered.views.values()].map((view) => ({
      id: view.id,
      title: view.title ?? null,
      widget: view.widget
        ? { kind: view.widget.kind, maxItems: view.widget.maxItems ?? null }
        : null,
      paramsSchema: z.toJSONSchema(view.params),
    })),
    automations: [...registered.automations.values()].map((automation) => ({
      key: automation.key,
      title: automation.title,
      cron: "cron" in automation.trigger ? automation.trigger.cron : null,
      usesAi: automation.usesAi === true,
      defaultMode: automation.defaultMode ?? "on",
    })),
    searchProviders: [...registered.searchProviders.values()].map(({ id, title }) => ({
      id,
      title,
    })),
    knowledgeProviders: [...registered.knowledgeProviders.keys()],
    linkables: [...registered.linkables.values()].map(({ entity, title, icon }) => ({
      entity,
      title: { ru: title.ru, en: title.en },
      icon,
    })),
    shares: [...registered.shares.keys()],
    commands: [...registered.commands.values()].map(({ name, description }) => ({
      name,
      description,
    })),
    subscriptions: [...registered.eventHandlers.keys()],
    exports: [...registered.exported.keys()],
    asks: {
      intakes: [...registered.asks.intakes.values()],
      followUps: [...registered.asks.followUps.values()],
      missing: [...registered.asks.missing.values()],
    },
  };
}
