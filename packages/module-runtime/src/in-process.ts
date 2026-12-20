import { activateBackend } from "./ctx-factory.ts";
import { type CtxOptions } from "./ctx/options.ts";
import type { ModuleInstance } from "./instance.ts";

/** Built-in and trusted modules run inside api or worker (ADR-0009) */
export async function activateInProcess(
  entryPath: string,
  options: CtxOptions,
): Promise<ModuleInstance> {
  const { runtime, backend } = await activateBackend(entryPath, options);
  return {
    slug: options.slug,
    where: "in-process",
    describe: async () => runtime.describe(),
    runTool: (name, input, context) => runtime.runTool(name, input, context),
    previewTool: (name, input, context) => runtime.previewTool(name, input, context),
    summarizeTool: (name, input, context) => runtime.summarizeTool(name, input, context),
    undoTool: (name, input, context) => runtime.undoTool(name, input, context),
    handleHttp: (request) => runtime.handleHttp(request),
    brief: (request) => runtime.runBrief(request),
    counter: (request) => runtime.runCounter(request),
    expectations: (request) => runtime.runExpectations(request),
    collectExport: (request) => runtime.collectExport(request),
    describeShares: (kind, request) => runtime.describeShares(kind, request),
    calendarLayers: async () => runtime.calendarLayers(),
    loadCalendarLayer: (id, range) => runtime.loadCalendarLayer(id, range),
    changeCalendarLayer: (id, kind, change) => runtime.changeCalendarLayer(id, kind, change),
    completeCalendarItem: (id, completion) => runtime.completeCalendarItem(id, completion),
    renderView: (id, params, context) => runtime.renderView(id, params, context),
    runAutomation: (key, run) => runtime.runAutomation(key, run),
    runCommand: (name, args, context) => runtime.runCommand(name, args, context),
    search: (id, query) => runtime.runSearch(id, query),
    knowledge: (id, query) => runtime.runKnowledge(id, query),
    resolveLinkables: (entity, request) => runtime.runLinkResolve(entity, request),
    searchLinkables: (entity, request) => runtime.runLinkSearch(entity, request),
    evaluateEntity: (name, payload, context) => runtime.evaluateEntity(name, payload, context),
    commitEntity: (name, payload, context) => runtime.commitEntity(name, payload, context),
    checkEntity: (name, payload) => runtime.checkEntity(name, payload),
    deliverEvent: (type, event) => runtime.deliverEvent(type, event),
    callExport: (fn, args, caller) => runtime.callExport(fn, args, caller),
    async stop() {
      try {
        await backend.deactivate?.();
      } finally {
        await runtime.close();
      }
    },
  };
}
