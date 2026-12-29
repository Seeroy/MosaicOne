// What the tools of a run are loaded by: a module, an MCP server or a rarely needed part of the core (ADR-0069)
import type { Localized } from "@mosaic/sdk";
import type { ToolSpec } from "./ports.ts";

/** the tool that loads a group during a run */
export const USE_MODULE = "use_module";
/** about 300 tokens of a guide go into the prompt or come with the loaded tools, the rest is read with get_help */
export const MAX_GUIDE_CHARS = 1200;

export interface ToolGroup {
  id: string;
  title: Localized;
  /** what it does and when it is needed, one English line of the prompt */
  summary: string;
  /** beginnings of words that load the group before the model is asked; shorter than four letters must match whole */
  keywords: readonly string[];
}

export const CORE_TOOL_GROUPS = {
  calendar: {
    id: "calendar",
    title: { ru: "Календарь", en: "Calendar" },
    summary:
      'The owner\'s calendar: anything they attend at a day and hour (an appointment, a visit, a meeting, "5 January 12:00 dentist"), and free time',
    keywords: [
      "календар",
      "событи",
      "встреч",
      "созвон",
      "прием",
      "расписан",
      "свободн",
      "calendar",
      "event",
      "meeting",
      "schedule",
      "appointment",
    ],
  },
  jobs: {
    id: "jobs",
    title: { ru: "Задания и фоновые задачи", en: "Jobs and background tasks" },
    summary:
      "Scheduled jobs (recurring work, digests, watching for news) and long background tasks that run without the owner",
    keywords: [
      "подборк",
      "дайджест",
      "задани",
      "фонов",
      "каждый",
      "каждую",
      "каждое",
      "ежедневн",
      "еженедельн",
      "следи",
      "мониторь",
      "digest",
      "background",
      "job",
      "every",
      "daily",
      "weekly",
      "monitor",
    ],
  },
  themes: {
    id: "themes",
    title: { ru: "Темы оформления", en: "Themes" },
    summary: "Colour themes and fonts of the hub's interface",
    keywords: [
      "тему",
      "темы",
      "тема",
      "оформлен",
      "шрифт",
      "цвет",
      "theme",
      "font",
      "colour",
      "color",
    ],
  },
  studio: {
    id: "studio",
    title: { ru: "Модули по описанию", en: "Writing modules" },
    summary: "Write, change and build a hub module from the owner's description",
    keywords: ["модул", "module", "plugin", "плагин"],
  },
  home: {
    id: "home",
    title: { ru: "Главный экран", en: "Main screen" },
    summary:
      "The owner's main screen: pin views, assemble widgets of your own, HTML widgets, arrange the board; load the modules a widget reads too",
    keywords: ["виджет", "дашборд", "главную", "главной", "widget", "dashboard"],
  },
  links: {
    id: "links",
    title: { ru: "Связи записей", en: "Record links" },
    summary:
      "Links between records of any modules, such as a note and a task: see what is linked to a record, link and unlink",
    keywords: [
      "связ",
      "свяж",
      "привяз",
      "привяж",
      "отвяз",
      "отвяж",
      "прикреп",
      "откреп",
      "link",
      "unlink",
      "related",
    ],
  },
  projects: {
    id: "projects",
    title: { ru: "Проекты", en: "Projects" },
    summary:
      "Projects collect files, notes, tasks and other records: list them, create one, put things in and take them out",
    keywords: ["проект", "project"],
  },
  drafts: {
    id: "drafts",
    title: { ru: "Черновики модулей", en: "Drafts of modules" },
    summary:
      "Drafts that modules proposed and that wait for the owner: list them, and save them when the owner asks to",
    keywords: ["черновик", "сохрани", "сохраняй", "draft", "save"],
  },
  extensions: {
    id: "extensions",
    title: { ru: "Расширения", en: "Extensions" },
    summary: "Find and install agent skills from catalogues, connect MCP servers",
    keywords: ["скилл", "расширени", "skill", "extension", "mcp"],
  },
} as const satisfies Record<string, ToolGroup>;

export type CoreToolGroupId = keyof typeof CORE_TOOL_GROUPS;

/** the screens of the hub that belong to a part of the core */
const CORE_SCREENS: ReadonlyArray<readonly [string, CoreToolGroupId]> = [
  ["/calendar", "calendar"],
  ["/settings/calendar", "calendar"],
  ["/projects", "projects"],
  ["/settings/jobs", "jobs"],
  ["/settings/appearance", "themes"],
  ["/settings/modules", "studio"],
  ["/settings/extensions", "extensions"],
  ["/settings/skills", "extensions"],
];

/** the group an open screen of the hub points at */
export function groupOfScreen(path: string): string | undefined {
  const [, section, slug] = path.split("/");
  if (section === "m") return slug || undefined;
  return CORE_SCREENS.find(([screen]) => path === screen || path.startsWith(`${screen}/`))?.[1];
}

/** a tool of a module belongs to it by its name; undefined: the tool is always sent */
export function groupOf(spec: Pick<ToolSpec, "name" | "group">): string | undefined {
  if (spec.group !== undefined) return spec.group;
  const dot = spec.name.indexOf(".");
  return dot > 0 ? spec.name.slice(0, dot) : undefined;
}

/** words of a name cut so that other forms of them match too */
export function nameKeywords(...names: readonly string[]): string[] {
  const words = names.flatMap((name) => normalized(name).match(/[\p{L}\p{N}]+/gu) ?? []);
  return words
    .filter((word) => word.length >= 3)
    .map((word) =>
      word.length > 6 ? word.slice(0, -2) : word.length > 4 ? word.slice(0, -1) : word,
    );
}

const MAX_SUMMARY = 180;

export const oneLine = (text: string): string => {
  const flat = text.replaceAll(/\s+/g, " ").trim();
  return flat.length <= MAX_SUMMARY ? flat : `${flat.slice(0, MAX_SUMMARY - 3)}...`;
};

/** the group of a module, worded from its manifest */
export function moduleToolGroup(manifest: {
  slug: string;
  name: Localized;
  description: Localized;
  keywords: readonly string[];
}): ToolGroup {
  const { slug, name, description, keywords } = manifest;
  return {
    id: slug,
    title: name,
    summary: oneLine(`${name.en} (${name.ru}): ${description.en}`),
    keywords: [...new Set([...keywords.map(normalized), ...nameKeywords(name.ru, name.en, slug)])],
  };
}

function normalized(text: string): string {
  return text.toLowerCase().replaceAll("ё", "е");
}

const matches = (word: string, keyword: string): boolean =>
  keyword.length < 4 ? word === keyword : word.startsWith(keyword);

/** the groups the words point at, the most pointed at first */
export function groupsInWords(texts: readonly string[], groups: readonly ToolGroup[]): string[] {
  const words = new Set(texts.flatMap((text) => normalized(text).match(/[\p{L}\p{N}]+/gu) ?? []));
  return groups
    .map((group) => ({
      id: group.id,
      score: group.keywords.filter((keyword) =>
        [...words].some((word) => matches(word, normalized(keyword))),
      ).length,
    }))
    .filter((found) => found.score > 0)
    .toSorted((a, b) => b.score - a.score)
    .map((found) => found.id);
}
