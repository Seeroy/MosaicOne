import { withoutShares } from "@mosaic/core";
import type { HostRequest } from "../host/protocol.ts";
import { openingOf } from "../share-entries.ts";
import { bindUser } from "../user-binding.ts";
import type { ModuleRuntime } from "./module-runtime.ts";

/** the opening is spent here: what the module calls from inside, other modules included, starts with none */
function enter<T>(userId: string, entry: HostRequest["type"], work: () => T): T {
  const share = openingOf(entry);
  return withoutShares(() => bindUser(userId, work, { share }));
}

/** every way into the code of a module that works for somebody runs bound to that user */
export function bindRunners(runtime: ModuleRuntime): ModuleRuntime {
  return {
    ...runtime,
    renderView: (id, params, context) =>
      enter(context.userId, "view", () => runtime.renderView(id, params, context)),
    runAutomation: (key, run) =>
      enter(run.userId, "automation.run", () => runtime.runAutomation(key, run)),
    runCommand: (name, args, context) =>
      enter(context.userId, "command.run", () => runtime.runCommand(name, args, context)),
    runSearch: (id, query) => enter(query.userId, "search", () => runtime.runSearch(id, query)),
    runKnowledge: (id, query) =>
      enter(query.userId, "knowledge", () => runtime.runKnowledge(id, query)),
    describeShares: (kind, request) =>
      enter(request.userId, "shares.describe", () => runtime.describeShares(kind, request)),
    runLinkResolve: (entity, request) =>
      enter(request.userId, "links.resolve", () => runtime.runLinkResolve(entity, request)),
    runLinkSearch: (entity, request) =>
      enter(request.userId, "links.search", () => runtime.runLinkSearch(entity, request)),
    evaluateEntity: (name, payload, context) =>
      enter(context.userId, "entity.evaluate", () =>
        runtime.evaluateEntity(name, payload, context),
      ),
    commitEntity: (name, payload, context) =>
      enter(context.userId, "entity.commit", () => runtime.commitEntity(name, payload, context)),
    deliverEvent: (type, event) =>
      enter(event.userId, "event.deliver", () => runtime.deliverEvent(type, event)),
    callExport: (fn, args, caller) =>
      enter(caller.userId, "export.call", () => runtime.callExport(fn, args, caller)),
    runTool: (name, input, context) =>
      enter(context.userId, "tool.run", () => runtime.runTool(name, input, context)),
    previewTool: (name, input, context) =>
      enter(context.userId, "tool.preview", () => runtime.previewTool(name, input, context)),
    summarizeTool: (name, input, context) =>
      enter(context.userId, "tool.summary", () => runtime.summarizeTool(name, input, context)),
    undoTool: (name, input, context) =>
      enter(context.userId, "tool.undo", () => runtime.undoTool(name, input, context)),
    handleHttp: (request) => enter(request.userId, "http", () => runtime.handleHttp(request)),
    runBrief: (request) => enter(request.userId, "brief", () => runtime.runBrief(request)),
    runExpectations: (request) =>
      enter(request.userId, "expectations", () => runtime.runExpectations(request)),
    runCounter: (request) => enter(request.userId, "counter", () => runtime.runCounter(request)),
    collectExport: (request) =>
      enter(request.userId, "data.export", () => runtime.collectExport(request)),
    loadCalendarLayer: (id, range) =>
      enter(range.userId, "calendar.load", () => runtime.loadCalendarLayer(id, range)),
    changeCalendarLayer: (id, kind, change) =>
      enter(change.userId, "calendar.change", () => runtime.changeCalendarLayer(id, kind, change)),
    completeCalendarItem: (id, completion) =>
      enter(completion.userId, "calendar.complete", () =>
        runtime.completeCalendarItem(id, completion),
      ),
  };
}
