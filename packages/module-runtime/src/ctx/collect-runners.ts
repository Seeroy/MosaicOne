import { type BriefSection, DataExportSchema, ExpectationsSchema, type Logger } from "@mosaic/sdk";
import type { ModuleRuntime } from "./module-runtime.ts";
import { type Registrations, registeredOf } from "./registrations.ts";

type CollectRunners =
  | "runBrief"
  | "runExpectations"
  | "runCounter"
  | "collectExport"
  | "calendarLayers"
  | "loadCalendarLayer"
  | "changeCalendarLayer"
  | "completeCalendarItem";

/** What the core gathers from every module at once: the brief, the counters, the export, the calendar */
export function collectRunners(
  registered: Registrations,
  logger: Logger,
): Pick<ModuleRuntime, CollectRunners> {
  return {
    async runBrief(request) {
      const sections: BriefSection[] = [];
      for (const provider of registered.briefProviders) {
        // one failing provider costs its block, not the whole brief
        try {
          sections.push(...(await provider(request)).filter((section) => section.lines.length > 0));
        } catch (error: unknown) {
          logger.warn("brief provider failed", {
            error: error instanceof Error ? error.message : String(error),
          });
        }
      }
      return sections;
    },
    async runExpectations(request) {
      const provider = registered.asks.expectations.get("day");
      return provider ? ExpectationsSchema.parse(await provider(request)) : [];
    },
    async runCounter(request) {
      let total = 0;
      const sections = new Map<string, number>();
      for (const { section, provider } of registered.counters) {
        try {
          const count = await provider(request);
          if (!Number.isInteger(count) || count <= 0) continue;
          if (section === undefined) total += count;
          else sections.set(section, (sections.get(section) ?? 0) + count);
        } catch (error: unknown) {
          logger.warn("counter provider failed", {
            error: error instanceof Error ? error.message : String(error),
          });
        }
      }
      return { total, sections: Object.fromEntries(sections) };
    },
    async collectExport(request) {
      const provider = registered.dataExports.get("data");
      // parsed on the side of the module: what leaves it is bounded and has no path out of its folder
      return provider ? DataExportSchema.parse(await provider(request)) : null;
    },
    calendarLayers: () =>
      [...registered.layers.values()].map((layer) => ({
        id: layer.id,
        title: layer.title,
        movable: layer.move !== undefined,
        resizable: layer.resize !== undefined,
        completable: layer.complete !== undefined,
        hatched: layer.hatched === true,
      })),
    loadCalendarLayer: async (id, range) =>
      registeredOf(registered.layers, "calendar layer", id).load(range),
    async changeCalendarLayer(id, kind, change) {
      const layer = registeredOf(registered.layers, "calendar layer", id);
      const handler = kind === "move" ? layer.move : layer.resize;
      if (!handler) throw new Error(`Calendar layer ${id} cannot be ${kind}d`);
      await handler.call(layer, change);
    },
    async completeCalendarItem(id, completion) {
      const layer = registeredOf(registered.layers, "calendar layer", id);
      if (!layer.complete) throw new Error(`Calendar layer ${id} has nothing to tick off`);
      await layer.complete(completion);
    },
  };
}
