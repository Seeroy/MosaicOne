import type { ModuleToolSource } from "../../module-tool-host.ts";
import type { ToolHost } from "../../ports.ts";
import { readToolOf } from "./compute.ts";
import type { AssembledWidget } from "./definition.ts";

/** tools of inactive modules pass so "Undo" can restore a widget, every run checks again anyway */
export function canSaveSources(
  host: ToolHost,
  modules: Pick<ModuleToolSource, "toolInfo">,
  widgets: ReadonlyArray<Pick<AssembledWidget, "sources">>,
): boolean {
  return widgets.every((widget) =>
    widget.sources.every(
      ({ tool }) =>
        readToolOf(host, tool) !== undefined ||
        (tool.includes(".") && modules.toolInfo(tool) === undefined),
    ),
  );
}
