import {
  Bell,
  Bug,
  CalendarBlank,
  ChartBar,
  ClockClockwise,
  ClockCounterClockwise,
  Cpu,
  Database,
  EyeSlash,
  GraduationCap,
  type Icon,
  IdentificationCard,
  Info,
  Key,
  ListChecks,
  LockKey,
  Palette,
  Play,
  Plug,
  Plugs,
  PlugsConnected,
  PuzzlePiece,
  Robot,
  Rss,
  ShareNetwork,
  ShieldCheck,
  SlidersHorizontal,
  TelegramLogo,
  Tag,
  UserCircle,
  UsersThree,
} from "@phosphor-icons/react";

// a page is a screen at /settings/<key>; the pages of one section are its tabs
export const GROUPS = [
  {
    key: "you",
    sections: [
      {
        key: "account",
        icon: UserCircle,
        pages: [
          { key: "account", icon: IdentificationCard },
          { key: "security", icon: ShieldCheck },
          { key: "data", icon: Database },
        ],
      },
      {
        key: "appearance",
        icon: Palette,
        pages: [
          { key: "appearance", icon: Palette },
          { key: "calendar", icon: CalendarBlank },
        ],
      },
      { key: "notifications", icon: Bell, pages: [{ key: "notifications", icon: Bell }] },
      { key: "sharing", icon: ShareNetwork, pages: [{ key: "sharing", icon: ShareNetwork }] },
    ],
  },
  {
    key: "assistant",
    sections: [
      {
        key: "ai",
        icon: Robot,
        pages: [
          { key: "ai", icon: SlidersHorizontal },
          { key: "models", icon: Cpu },
          { key: "providers", icon: Plug },
        ],
      },
      {
        key: "schedule",
        icon: ClockClockwise,
        pages: [
          { key: "jobs", icon: ListChecks },
          { key: "automations", icon: ClockClockwise },
        ],
      },
      {
        key: "extensions",
        icon: PlugsConnected,
        pages: [
          { key: "extensions", icon: Plugs },
          { key: "skills", icon: GraduationCap },
          { key: "sources", icon: Rss },
        ],
      },
      { key: "usage", icon: ChartBar, pages: [{ key: "usage", icon: ChartBar }] },
    ],
  },
  {
    key: "links",
    sections: [
      { key: "modules", icon: PuzzlePiece, pages: [{ key: "modules", icon: PuzzlePiece }] },
      { key: "telegram", icon: TelegramLogo, pages: [{ key: "telegram", icon: TelegramLogo }] },
      { key: "apiKeys", icon: Key, pages: [{ key: "api-keys", icon: Key }] },
    ],
  },
  {
    key: "hub",
    sections: [
      { key: "users", icon: UsersThree, pages: [{ key: "users", icon: UsersThree }] },
      {
        key: "journal",
        icon: ClockCounterClockwise,
        pages: [
          { key: "audit", icon: ClockCounterClockwise },
          { key: "runs", icon: Play },
          { key: "logs", icon: Bug },
        ],
      },
      {
        key: "about",
        icon: Info,
        pages: [
          { key: "about", icon: Tag },
          { key: "encryption", icon: LockKey },
          { key: "privacy", icon: EyeSlash },
        ],
      },
    ],
  },
] as const;

type Group = (typeof GROUPS)[number];
export type SettingsSectionKey = Group["sections"][number]["key"];
export type SettingsPageKey = Group["sections"][number]["pages"][number]["key"];

export interface SettingsPageEntry {
  key: SettingsPageKey;
  icon: Icon;
}

interface SettingsSection {
  key: SettingsSectionKey;
  icon: Icon;
  pages: readonly SettingsPageEntry[];
}

export interface SettingsGroup {
  key: Group["key"];
  sections: readonly SettingsSection[];
}

const SECTIONS: readonly SettingsSection[] = GROUPS.flatMap(
  (group): readonly SettingsSection[] => group.sections,
);

/** The page of a path, also of a screen deeper than the page itself */
export function settingsPageOf(pathname: string): SettingsPageKey | undefined {
  const [, root, name] = pathname.split("/");
  if (root !== "settings") return undefined;
  return SECTIONS.flatMap((section) => section.pages).find((page) => page.key === name)?.key;
}

export function sectionOf(pathname: string): SettingsSection | undefined {
  const page = settingsPageOf(pathname);
  return SECTIONS.find((section) => section.pages.some((item) => item.key === page));
}
