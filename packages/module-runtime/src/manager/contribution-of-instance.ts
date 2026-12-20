import type { Manifest } from "@mosaic/sdk";
import { contributionOf, type ModuleContribution } from "../contributions.ts";
import type { CalendarLayerInfo, ModuleDescription, ModuleInstance } from "../instance.ts";
import type { InstalledPackage } from "./start-instance.ts";

export function contributionOfInstance(
  row: InstalledPackage,
  manifest: Manifest,
  instance: ModuleInstance,
  description: ModuleDescription,
  layers: CalendarLayerInfo[],
): ModuleContribution {
  const { slug } = row;
  return contributionOf(manifest, {
    where: instance.where,
    tools: description.tools.map((tool) => tool.name),
    entities: description.entities,
    views: description.views,
    automations: description.automations,
    searchProviders: description.searchProviders,
    knowledgeProviders: description.knowledgeProviders,
    linkables: description.linkables,
    commands: description.commands.map((command) => ({
      ...command,
      // a built-in module has the short name; any other carries its slug, so it cannot pose as one
      command:
        row.trust === "builtin" ? command.name : `${slug.replaceAll("-", "_")}_${command.name}`,
    })),
    calendarLayers: layers,
    exports: description.exports,
    subscriptions: description.subscriptions,
    asks: description.asks,
  });
}
