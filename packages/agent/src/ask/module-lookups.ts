import { toLocale } from "@mosaic/i18n";
import { filterToolHost } from "../core-tools.ts";
import { type ModuleToolSource, moduleToolHost } from "../module-tool-host.ts";
import type { ToolHost, ToolSpec } from "../ports.ts";
import type { FindBook } from "./find-book.ts";
import { moduleSectionId } from "./sections.ts";

/** The modules as a question sees them; ModuleManager satisfies it as is */
export interface AskModules extends ModuleToolSource {
  contributions(): ReadonlyArray<{ slug: string; name: { ru: string; en: string } }>;
}

// the runtime refuses a tool whose name does not start with the slug of its module
const slugOf = (name: string): string => name.slice(0, name.indexOf("."));

/** only module reads declared to leave nothing behind, from modules the owner left open */
export function moduleLookups(
  modules: AskModules,
  hidden: ReadonlySet<string>,
  book: FindBook,
): ToolHost {
  const open = (spec: ToolSpec): boolean =>
    spec.kind === "read" && spec.lookup === true && !hidden.has(moduleSectionId(slugOf(spec.name)));
  const host = filterToolHost(moduleToolHost(modules), open);
  return {
    list: host.list,
    find: host.find,
    preview: host.preview,
    ...(host.summary && { summary: host.summary }),
    ...(host.groups && { groups: host.groups }),
    undo: host.undo,
    run: async (name, input, context) => {
      const output = await host.run(name, input, context);
      const slug = slugOf(name);
      const module = modules.contributions().find((item) => item.slug === slug);
      const title = module?.name[toLocale(context.locale)] ?? slug;
      const ref = book.add({ title, path: `/m/${slug}`, source: "module" });
      book.saw(output);
      return { cite: [{ ref, title }], data: output };
    },
  };
}
