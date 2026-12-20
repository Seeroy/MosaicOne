// Which tools of a run the model is sent, and how it gets the rest (ADR-0069)
import { callLine } from "@mosaic/sdk";
import { toLocale } from "@mosaic/i18n";
import { z } from "zod";
import { toolTokens } from "./context.ts";
import { toModelName } from "./loop/tools.ts";
import type { ToolHost, ToolSpec } from "./ports.ts";
import {
  CORE_TOOL_GROUPS,
  groupOf,
  groupsInWords,
  MAX_GUIDE_CHARS,
  oneLine,
  type ToolGroup,
  USE_MODULE,
} from "./tool-groups.ts";

export interface ToolLimits {
  /** the most tools one request may carry: OpenAI, Azure, Gemini and DeepSeek stop at 128 */
  max: number;
  /** up to this many tools of this weight everything is sent and no step is spent on loading */
  sendAll: { tools: number; tokens: number };
  /** loading without the model stops here and leaves room for what it asks for itself */
  preselect: number;
}

export const TOOL_LIMITS = {
  max: 128,
  sendAll: { tools: 50, tokens: 12_000 },
  preselect: 80,
} as const satisfies ToolLimits;

/** the groups loaded in a part of a conversation, oldest first */
export interface LoadedToolStore {
  read(conversationId: string, partId: string | null): Promise<string[]>;
  save(conversationId: string, partId: string | null, groups: string[]): Promise<void>;
}

export interface ShelfRequest {
  /** every tool of the run, already narrowed to what its kind and mode allow */
  host: ToolHost;
  /** loaded earlier in this part of the conversation */
  loaded: readonly string[];
  /** the words of the request */
  texts: readonly string[];
  /** groups the screen, the project or a reply point at */
  pointed: readonly string[];
  limits?: ToolLimits | undefined;
  save?: ((groups: string[]) => Promise<void>) | undefined;
}

export interface ToolCatalog {
  /** every group of the run in a stable order */
  groups: readonly ToolGroup[];
  loaded(): readonly string[];
}

export interface Shelf {
  /** `list` holds only what the model is sent now; everything else answers for any tool of the run */
  tools: ToolHost;
  /** null: every tool is sent */
  catalog: ToolCatalog | null;
}

const fits = (specs: readonly ToolSpec[], limits: ToolLimits): boolean =>
  specs.length <= Math.min(limits.sendAll.tools, limits.max) &&
  toolTokens(specs) <= limits.sendAll.tokens;

interface Sorted {
  base: ToolSpec[];
  /** specs whose own words follow what is loaded; they go last, so loading keeps the start of the list */
  following: ToolSpec[];
  byGroup: Map<string, ToolSpec[]>;
}

function sorted(specs: readonly ToolSpec[]): Sorted {
  const result: Sorted = { base: [], following: [], byGroup: new Map() };
  for (const spec of specs) {
    const group = groupOf(spec);
    if (spec.narrow) result.following.push(spec);
    else if (group === undefined) result.base.push(spec);
    else result.byGroup.set(group, [...(result.byGroup.get(group) ?? []), spec]);
  }
  return result;
}

const isCoreGroup = (id: string): id is keyof typeof CORE_TOOL_GROUPS =>
  Object.hasOwn(CORE_TOOL_GROUPS, id);

function describe(id: string, host: ToolHost, specs: readonly ToolSpec[]): ToolGroup {
  if (isCoreGroup(id)) return CORE_TOOL_GROUPS[id];
  const own = host.groups?.().find((group) => group.id === id);
  if (own) return own;
  const labels = specs.map((spec) => spec.label.en).join(", ");
  return { id, title: { ru: id, en: id }, summary: oneLine(labels), keywords: [id] };
}

type Outcome = "loaded" | "already" | "unknown" | "full";

/** the loaded groups of one run and the room left for more */
function loader(all: Sorted, limits: ToolLimits) {
  const room = Math.max(limits.max - all.base.length - all.following.length - 1, 0);
  const taken = new Map<string, number>();
  const evicted: string[] = [];
  let used = 0;
  return {
    taken,
    /** every group unloaded to make room, in order */
    evicted,
    used: (): number => used,
    room,
    /** `order` lists groups oldest use first, `keep` never leaves to make room */
    add(
      id: string,
      ceiling: number = room,
      order: readonly string[] = [],
      keep: ReadonlySet<string> = new Set(),
    ): Outcome {
      if (taken.has(id)) return "already";
      const size = all.byGroup.get(id)?.length;
      if (size === undefined) return "unknown";
      const cap = Math.min(ceiling, room);
      // a group that could never fit whole, such as a huge MCP server, is cut to what there is room for
      const countAt = (now: number): number => (size > room ? room - now : size);
      const fitsAt = (now: number): boolean => countAt(now) > 0 && now + countAt(now) <= cap;
      let now = used;
      const victims: string[] = [];
      for (const victim of order) {
        if (fitsAt(now)) break;
        if (!taken.has(victim) || keep.has(victim)) continue;
        victims.push(victim);
        now -= taken.get(victim) ?? 0;
      }
      // nothing is unloaded unless that is enough
      if (!fitsAt(now)) return "full";
      for (const victim of victims) {
        used -= taken.get(victim) ?? 0;
        taken.delete(victim);
        evicted.push(victim);
      }
      const count = countAt(used);
      taken.set(id, count);
      used += count;
      return "loaded";
    },
  };
}

const UseModuleInput = z.object({
  modules: z
    .union([z.string().transform((one) => [one]), z.array(z.string()).min(1).max(8)])
    .describe("Ids from the list of tool groups"),
});

const USE_LABEL = { ru: "Подключаю инструменты", en: "Load tools" } as const;

function useModuleSpec(groups: readonly ToolGroup[]): ToolSpec {
  return {
    name: USE_MODULE,
    label: USE_LABEL,
    description:
      "Load the tools of one or more groups from the list in the instructions; you can call them from your next step and they stay while you use them. When a request carries too many tools, the least recently used groups are unloaded and named in `unloaded`: ask for one again only if you still need it. Ask for everything the request needs in one call.",
    kind: "read",
    reversible: false,
    inputSchema: {
      type: "object",
      properties: {
        modules: {
          type: "array",
          items: { type: "string", enum: groups.map((group) => group.id) },
          minItems: 1,
          maxItems: 8,
          description: "Ids from the list of tool groups",
        },
      },
      required: ["modules"],
    },
  };
}

const isLoader = (name: string): boolean => name === USE_MODULE;

const cut = (guide: string, id: string): string =>
  guide.length <= MAX_GUIDE_CHARS
    ? guide
    : `${guide.slice(0, MAX_GUIDE_CHARS)}\n(cut; get_help with module "${id}" returns the whole guide)`;

/** Opens the tools of a run: all of them when they are few, otherwise the base and the groups asked for */
export async function openShelf(request: ShelfRequest): Promise<Shelf> {
  const { host } = request;
  const limits = request.limits ?? TOOL_LIMITS;
  const specs = host.list();
  const all = sorted(specs);
  if (all.byGroup.size === 0 || fits(specs, limits)) return { tools: host, catalog: null };

  const groups = [...all.byGroup]
    .map(([id, own]) => describe(id, host, own))
    .toSorted((a, b) => a.id.localeCompare(b.id));
  const state = loader(all, limits);
  // what was loaded before stays stored even when this run has no such tools or no room for them
  let kept = [...request.loaded];
  for (const id of request.loaded) state.add(id);
  // groups that pointed, were loaded or were used in this run never leave it, so one answer cannot thrash
  const pinned = new Set<string>(request.pointed);

  async function commit(before: string): Promise<void> {
    if (kept.join("\n") !== before) await request.save?.([...kept]);
  }

  /** moves a group to the newest end of the order of use */
  const touch = (id: string): void => {
    kept = [...kept.filter((other) => other !== id), id];
  };

  /** loads in the order given, unloads the least recently used when there is no room, and stores the order */
  async function take(ids: readonly string[], ceiling?: number) {
    const before = kept.join("\n");
    const unique = [...new Set(ids)];
    const keep = new Set([...pinned, ...unique]);
    const mark = state.evicted.length;
    const outcomes = unique.map((id) => [id, state.add(id, ceiling, kept, keep)] as const);
    const gone = state.evicted.slice(mark);
    kept = kept.filter((id) => !gone.includes(id));
    for (const [id, outcome] of outcomes) {
      if (outcome !== "loaded" && outcome !== "already") continue;
      pinned.add(id);
      touch(id);
    }
    await commit(before);
    return { outcomes, gone };
  }
  await take(request.pointed);
  await take(groupsInWords(request.texts, groups), limits.preselect - all.base.length - 1);

  const groupOfTool = new Map(specs.map((spec) => [spec.name, groupOf(spec)] as const));
  async function noteUse(name: string): Promise<void> {
    const id = groupOfTool.get(name);
    if (id === undefined || !state.taken.has(id)) return;
    const before = kept.join("\n");
    pinned.add(id);
    touch(id);
    await commit(before);
  }

  const useModule = useModuleSpec(groups);
  const hidden = (id: string): boolean => all.byGroup.has(id) && !state.taken.has(id);
  const list = (): ToolSpec[] => [
    ...all.base,
    useModule,
    ...[...state.taken].flatMap(([id, count]) => all.byGroup.get(id)?.slice(0, count) ?? []),
    ...all.following.flatMap((spec) => spec.narrow?.(hidden) ?? []),
  ];
  const guideOf = (id: string): string | undefined =>
    host.skills?.().find((skill) => skill.slug === id && skill.text !== "")?.text;

  async function load(ids: readonly string[]) {
    const { outcomes, gone } = await take(ids);
    const named = (wanted: Outcome): string[] =>
      outcomes.filter(([, outcome]) => outcome === wanted).map(([id]) => id);
    const added = named("loaded");
    const unknown = named("unknown");
    const full = named("full");
    if (added.length === 0 && named("already").length === 0) {
      if (full.length > 0)
        throw new Error(
          `No room for more tools in one request (${limits.max} at most): ${full.join(", ")} cannot be loaded, because everything loaded was loaded or used in this answer. Finish with the loaded tools and say what could not be done here; nothing is needed from the owner`,
        );
      throw new Error(
        `No such group: ${unknown.join(", ")}. The groups are: ${groups.map((group) => group.id).join(", ")}`,
      );
    }
    return {
      loaded: added.map((id) => {
        const guide = guideOf(id);
        const own = all.byGroup.get(id) ?? [];
        const count = state.taken.get(id) ?? 0;
        return {
          module: id,
          tools: own.slice(0, count).map((spec) => toModelName(spec.name)),
          ...(count < own.length && { leftOut: own.length - count }),
          ...(guide !== undefined && { guide: cut(guide, id) }),
        };
      }),
      ...(named("already").length > 0 && { alreadyLoaded: named("already") }),
      ...(unknown.length > 0 && { unknown }),
      ...(gone.length > 0 && { unloaded: gone }),
      ...(full.length > 0 && { noRoom: full }),
      note: "Call the tools from your next step.",
    };
  }

  const tools: ToolHost = {
    list,
    find: (name) => (isLoader(name) ? useModule : host.find(name)),
    run: async (name, input, context) => {
      if (isLoader(name)) return load(UseModuleInput.parse(input).modules);
      await noteUse(name);
      return host.run(name, input, context);
    },
    summary: async (name, input, context) => {
      if (!isLoader(name)) return (await host.summary?.(name, input, context)) ?? null;
      const asked = UseModuleInput.safeParse(input);
      const locale = toLocale(context.locale);
      const titles = asked.success
        ? asked.data.modules.map(
            (id) => groups.find((group) => group.id === id)?.title[locale] ?? id,
          )
        : [];
      return callLine(USE_LABEL, context.locale, titles.join(", ") || null);
    },
    preview: async (name, input, context) =>
      isLoader(name) ? null : host.preview(name, input, context),
    undo: (name, input, context, output) => host.undo(name, input, context, output),
    // the guide of a group comes with its tools, a guide of a module without tools stays
    skills: () => (host.skills?.() ?? []).filter((skill) => !hidden(skill.slug)),
    async reveal(modelName) {
      const spec = specs.find((candidate) => toModelName(candidate.name) === modelName);
      const group = spec && groupOf(spec);
      if (group === undefined) return false;
      // a model may ask for the group and call its tool in the same answer
      await take([group]);
      return list().some((candidate) => toModelName(candidate.name) === modelName);
    },
  };
  return { tools, catalog: { groups, loaded: () => [...state.taken.keys()] } };
}

/** For a run too short to spend a step on loading: the base, then the groups the words point at, then the rest while they fit */
export function trimToWords(
  host: ToolHost,
  texts: readonly string[],
  max: number,
): readonly ToolSpec[] {
  const specs = host.list();
  if (specs.length <= max) return specs;
  const all = sorted(specs);
  const groups = [...all.byGroup].map(([id, own]) => describe(id, host, own));
  const ordered = [...new Set([...groupsInWords(texts, groups), ...all.byGroup.keys()])];
  const base = [...all.base, ...all.following].slice(0, max);
  const picked = [...base];
  for (const id of ordered) {
    const own = all.byGroup.get(id) ?? [];
    if (picked.length + own.length <= max) picked.push(...own);
  }
  return picked;
}
