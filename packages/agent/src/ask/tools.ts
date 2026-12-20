import { z } from "zod";
import {
  compositeToolHost,
  type CoreTool,
  coreToolHost,
  defineCoreTool,
  filterToolHost,
} from "../core-tools.ts";
import type { ToolHost } from "../ports.ts";
import type { CoreSearchSource, HubSearch, HubSearchGroup } from "../search/hub-search.ts";
import { TOOL_LIMITS, trimToWords } from "../tool-shelf.ts";
import { type Find, type FindBook, isScreenPath } from "./find-book.ts";
import { type AskModules, moduleLookups } from "./module-lookups.ts";
import { moduleSectionId } from "./sections.ts";

/** core tools only, modules offer theirs through moduleLookups */
export const ASK_TOOL_NAMES: ReadonlySet<string> = new Set([
  "search",
  "memory_read",
  "artifact_read",
  "calendar_list",
]);

/** A reading tool of the core and the things its result shows, which the answer may then cite */
export interface AskReader {
  section: CoreSearchSource;
  tool: CoreTool;
  finds(output: unknown): Find[];
}

export interface AskToolsOptions {
  hub: HubSearch;
  readers: readonly AskReader[];
  modules?: AskModules | undefined;
  /** section ids the owner keeps from the model, see `AskSectionIdSchema` */
  hidden: ReadonlySet<string>;
  book: FindBook;
  /** its words choose the modules when there are too many reads to send them all */
  question?: string | undefined;
}

const SNIPPET_CHARS = 300;

function searchTool({ hub, hidden, book }: AskToolsOptions): CoreTool {
  const shown = (group: HubSearchGroup) =>
    group.source !== "module" || !hidden.has(moduleSectionId(group.slug));
  return defineCoreTool({
    name: "search",
    label: { ru: "Поиск по хабу", en: "Search the hub" },
    description:
      "Search the owner's data: modules, chat messages, projects of chats, artifacts, calendar events, memory files and jobs. Matches the words as written, not by meaning: pass one or two words of the thing, not the question. Every hit has a number `ref` to cite it by.",
    kind: "read",
    input: z.object({
      query: z.string().trim().min(1).max(200),
      limit: z.number().int().min(1).max(10).default(6).describe("Hits per group"),
    }),
    run: async ({ query, limit }, context) => {
      const groups = await hub.search(
        { ...context, query, limit, hidden },
        (source) => !hidden.has(source),
      );
      const found = groups.filter(shown).map((group) => ({
        group: group.title,
        hits: group.hits.map((hit) => {
          const own =
            hit.path !== undefined && isScreenPath(hit.path)
              ? hit.path
              : group.source === "module"
                ? `/m/${group.slug}`
                : "";
          return {
            ref: book.add({ title: hit.title, path: own, source: group.source }),
            id: hit.id,
            title: hit.title,
            snippet: hit.snippet?.slice(0, SNIPPET_CHARS),
          };
        }),
      }));
      book.saw(found);
      return { groups: found };
    },
  });
}

const reading = ({ tool, finds }: AskReader, book: FindBook): CoreTool => ({
  ...tool,
  run: async (input, context) => {
    const output = await tool.run(input, context);
    const cite = finds(output).map((find) => ({ ref: book.add(find), title: find.title }));
    book.saw(output);
    return { cite, data: output };
  },
});

/** The only host a question runs with: reading tools, from the sections the owner left open */
export function createAskTools(options: AskToolsOptions): ToolHost {
  const readers = options.readers
    .filter((reader) => !options.hidden.has(reader.section))
    .map((reader) => reading(reader, options.book));
  const core = filterToolHost(
    coreToolHost([searchTool(options), ...readers]),
    (spec) => spec.kind === "read" && ASK_TOOL_NAMES.has(spec.name),
  );
  const { modules, hidden, book } = options;
  if (!modules) return core;
  const all = compositeToolHost([core, moduleLookups(modules, hidden, book)]);
  // three steps leave none for loading tools, and `search` finds the things of every module anyway
  const sent = new Set(
    trimToWords(all, [options.question ?? ""], TOOL_LIMITS.sendAll.tools).map((spec) => spec.name),
  );
  return filterToolHost(all, (spec) => sent.has(spec.name));
}
