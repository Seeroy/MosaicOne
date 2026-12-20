import type { AsyncLocalStorage } from "node:async_hooks";
import { translatorOf } from "@mosaic/sdk";
import { z } from "zod";
import { localeDictionary } from "./dictionary.ts";
import type { ModuleRuntime } from "./module-runtime.ts";
import type { CtxOptions } from "./options.ts";
import { CommandOutcomeShape } from "./outcome-shapes.ts";
import { type Registrations, registeredOf } from "./registrations.ts";

const AUTOMATION_TIMEOUT_MS = 10 * 60_000;

type CallRunners =
  | "renderView"
  | "runAutomation"
  | "runCommand"
  | "runSearch"
  | "runKnowledge"
  | "runLinkResolve"
  | "runLinkSearch"
  | "deliverEvent"
  | "callExport"
  | "handleHttp";

export function callRunners(
  { slug, localesDir }: CtxOptions,
  registered: Registrations,
  running: AsyncLocalStorage<string>,
): Pick<ModuleRuntime, CallRunners> {
  const dictionary = localeDictionary(localesDir);
  return {
    async renderView(id, params, context) {
      const view = registeredOf(registered.views, "view", id);
      const data = await view.load({ params: view.params.parse(params ?? {}), ctx: context });
      const t = translatorOf(await dictionary(context.locale));
      return {
        title: view.title ?? null,
        widget: view.widget
          ? { kind: view.widget.kind, maxItems: view.widget.maxItems ?? null }
          : null,
        node: view.render(data, t),
      };
    },
    async runAutomation(key, run) {
      const automation = registeredOf(registered.automations, "automation", key);
      // a scheduled run has nobody to ask for parameters, so the schema's defaults are the parameters
      const params = (automation.params ?? z.object({})).parse({});
      await running.run(key, () =>
        automation.run({
          params,
          ctx: { ...run, signal: AbortSignal.timeout(AUTOMATION_TIMEOUT_MS) },
        }),
      );
    },
    async runCommand(name, args, context) {
      const command = registeredOf(registered.commands, "command", name);
      return CommandOutcomeShape.parse(await command.run({ args, ctx: context }));
    },
    async runSearch(id, query) {
      const provider = registeredOf(registered.searchProviders, "search provider", id);
      return [...(await provider.search(query))];
    },
    async runKnowledge(id, query) {
      const provider = registeredOf(registered.knowledgeProviders, "knowledge provider", id);
      const { records, total } = await provider.records(query);
      return { records: [...records], total };
    },
    async runLinkResolve(entity, request) {
      return [
        ...(await registeredOf(registered.linkables, "linkable kind", entity).resolve(request)),
      ];
    },
    async runLinkSearch(entity, request) {
      return [
        ...(await registeredOf(registered.linkables, "linkable kind", entity).search(request)),
      ];
    },
    async deliverEvent(type, event) {
      for (const handler of registered.eventHandlers.get(type) ?? []) await handler(event);
    },
    async callExport(fn, args, caller) {
      const handler = registered.exported.get(fn);
      if (!handler) throw new Error(`${slug} does not export ${fn}`);
      return handler(args, caller);
    },
    async handleHttp(request) {
      const route = registered.routes.find(
        (candidate) => candidate.method === request.method && candidate.path === request.path,
      );
      return route ? await route.handler(request) : null;
    },
  };
}
