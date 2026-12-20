import {
  Archive,
  Brain,
  CalendarBlank,
  ChatCircleDots,
  ChatsCircle,
  CheckCircle,
  DeviceMobile,
  Gear,
  House,
  type Icon,
  ListChecks,
  MagnifyingGlass,
  PuzzlePiece,
  SealCheck,
  TelegramLogo,
  TreeStructure,
} from "@phosphor-icons/react";
import type { Destination } from "@/features/command-palette/palette-item.ts";

/** A screen a step may open */
type TourPath = Destination | "/chat";

/** The key of the words of a core step under `tour.steps` */
type CoreWords =
  | "home"
  | "chat"
  | "chatNoAi"
  | "chats"
  | "confirm"
  | "modules"
  | "sections"
  | "calendar"
  | "memory"
  | "artifacts"
  | "jobs"
  | "search"
  | "settings"
  | "telegram"
  | "miniapp"
  | "miniappInside"
  | "done";

type StepWords =
  | { kind: "core"; key: CoreWords }
  /** the words of a module come from its manifest, already in the owner's language */
  | { kind: "module"; title: string; text: string; color: string };

export interface TourStep {
  /** what the server remembers as passed */
  id: string;
  words: StepWords;
  icon: Icon;
  /** null stays on the current screen */
  href: TourPath | null;
  /** `data-tour` values by priority, the first one on screen is lit */
  targets: readonly string[];
}

export interface TourModule {
  slug: string;
  icon: Icon;
  color: string;
  /** the module opens into sub-sections in the navigation */
  sections: boolean;
  step: { title: string; text: string; path: string; target: string | null } | null;
}

/** What of the hub is there to be shown: a part that is off or not installed has no step */
export interface TourFacts {
  miniApp: boolean;
  /** a model answers in the chat */
  ai: boolean;
  bot: boolean;
  miniAppOn: boolean;
  modules: readonly TourModule[];
}

const core = (
  id: string,
  icon: Icon,
  href: TourPath | null,
  targets: readonly string[],
  key: CoreWords,
): TourStep => ({ id, words: { kind: "core", key }, icon, href, targets });

function moduleSteps(modules: readonly TourModule[]): TourStep[] {
  return modules.flatMap(({ slug, icon, color, step }) => {
    if (!step) return [];
    const href: `/m/${string}` = step.path === "/" ? `/m/${slug}` : `/m/${slug}${step.path}`;
    const own = step.target === null ? [] : [`${slug}.${step.target}`];
    return [
      {
        id: `module:${slug}`,
        words: { kind: "module" as const, title: step.title, text: step.text, color },
        icon,
        href,
        targets: [...own, `module:${slug}`, "module-screen"],
      },
    ];
  });
}

export function tourSteps(facts: TourFacts): TourStep[] {
  const { ai, miniApp, modules } = facts;
  const when = (shown: boolean, step: TourStep): TourStep[] => (shown ? [step] : []);
  return [
    core("home", House, "/", ["home-board", "nav-home"], "home"),
    core("chat", ChatCircleDots, "/chat", ["composer", "nav-chat"], ai ? "chat" : "chatNoAi"),
    ...when(ai, core("chats", ChatsCircle, "/chats", ["new-chat", "nav-chat"], "chats")),
    ...when(ai, core("confirm", SealCheck, "/chat", ["confirmation", "composer"], "confirm")),
    ...when(
      modules.length > 0,
      core("modules", PuzzlePiece, null, ["nav-modules", "nav-more"], "modules"),
    ),
    ...when(
      modules.some((module) => module.sections),
      core("sections", TreeStructure, null, ["nav-sections", "nav-more"], "sections"),
    ),
    ...moduleSteps(modules),
    core("calendar", CalendarBlank, "/calendar", ["calendar-views", "nav-calendar"], "calendar"),
    core("memory", Brain, "/memory", ["memory-new", "nav-memory"], "memory"),
    core("artifacts", Archive, "/artifacts", ["artifacts-tabs", "nav-artifacts"], "artifacts"),
    ...when(ai, core("jobs", ListChecks, "/settings/jobs", ["jobs-create", "nav-jobs"], "jobs")),
    // the Mini App has no palette
    ...when(!miniApp, core("search", MagnifyingGlass, null, ["nav-search", "nav-more"], "search")),
    core(
      "settings",
      Gear,
      "/settings/account",
      ["settings-nav", "settings-back", "nav-settings"],
      "settings",
    ),
    ...when(
      facts.bot,
      core("telegram", TelegramLogo, "/settings/telegram", ["telegram-bot"], "telegram"),
    ),
    ...when(
      miniApp || (facts.bot && facts.miniAppOn),
      miniApp
        ? core("miniapp", DeviceMobile, null, ["miniapp-tabs"], "miniappInside")
        : core("miniapp", DeviceMobile, "/settings/telegram", ["telegram-miniapp"], "miniapp"),
    ),
    core("done", CheckCircle, null, [], "done"),
  ];
}

/** The step to stand on: the one asked for while it exists, else the first not passed yet */
export function stepAt(
  steps: readonly TourStep[],
  at: string,
  seen: readonly string[],
): TourStep | undefined {
  return (
    steps.find((step) => step.id === at) ??
    steps.find((step) => !seen.includes(step.id)) ??
    steps.at(-1)
  );
}

/** Where "Start" or "Continue" leads */
export const resumeAt = (steps: readonly TourStep[], seen: readonly string[]): string | undefined =>
  (steps.find((step) => !seen.includes(step.id)) ?? steps.at(-1))?.id;
