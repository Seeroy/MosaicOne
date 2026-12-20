import { SetMetadata } from "@nestjs/common";

// a route that names no section is closed to API tokens (spec 11.1, ADR-0026)

export const TOKEN_SECTIONS = [
  "modules",
  "chats",
  "memory",
  "artifacts",
  "calendar",
  "jobs",
  "notifications",
  "journal",
  "usage",
  "ai",
  "settings",
] as const;
export type TokenSectionId = (typeof TOKEN_SECTIONS)[number];

export const TOKEN_LEVELS = ["read", "write"] as const;
export type TokenLevel = (typeof TOKEN_LEVELS)[number];

export type TokenPermissions = Partial<Record<TokenSectionId, TokenLevel>>;

type Requirement = readonly [TokenSectionId, TokenLevel];

export interface SectionRule {
  levels: readonly TokenLevel[];
  /** levels that are hard to undo, spend money or widen access */
  dangerous: readonly TokenLevel[];
  /** the section mixes the data of every module, so a token limited to some modules cannot have it */
  allModulesOnly: boolean;
  /** what else the token must hold, because this section is a way into it */
  requires: (level: TokenLevel) => readonly Requirement[];
}

const nothing = (): readonly Requirement[] => [];
const both: readonly TokenLevel[] = ["read", "write"];
const at = (level: TokenLevel, ...sections: TokenSectionId[]): Requirement[] =>
  sections.map((section) => [section, level]);

export const SECTION_RULES: Readonly<Record<TokenSectionId, SectionRule>> = {
  modules: { levels: both, dangerous: ["write"], allModulesOnly: false, requires: nothing },
  // the agent reads and writes all of these on a message, and a token that writes here can approve its drafts
  chats: {
    levels: both,
    dangerous: ["write"],
    allModulesOnly: true,
    requires: (level) => at(level, "modules", "memory", "artifacts", "calendar", "jobs"),
  },
  memory: { levels: both, dangerous: ["write"], allModulesOnly: true, requires: nothing },
  artifacts: { levels: both, dangerous: ["write"], allModulesOnly: true, requires: nothing },
  // the layers of the calendar are the modules' data, moving one writes to its module
  calendar: {
    levels: both,
    dangerous: ["write"],
    allModulesOnly: true,
    requires: (level) => at(level, "modules"),
  },
  // a run of a job reads all of these and its result is read back here
  jobs: {
    levels: both,
    dangerous: ["write"],
    allModulesOnly: true,
    requires: () => at("read", "modules", "memory", "artifacts", "calendar"),
  },
  // briefs, reminders and results of jobs arrive as notifications
  notifications: {
    levels: both,
    dangerous: [],
    allModulesOnly: true,
    requires: () => at("read", "modules", "calendar", "jobs"),
  },
  // the audit and the logs quote what happened everywhere
  journal: {
    levels: ["read"],
    dangerous: [],
    allModulesOnly: true,
    requires: () => at("read", "modules", "chats", "memory", "artifacts", "calendar", "jobs"),
  },
  usage: { levels: both, dangerous: ["write"], allModulesOnly: false, requires: nothing },
  ai: { levels: both, dangerous: ["write"], allModulesOnly: false, requires: nothing },
  settings: { levels: both, dangerous: ["write"], allModulesOnly: false, requires: nothing },
};

export type TokenAccess =
  | { kind: "session" }
  | { kind: "section"; section: TokenSectionId; level?: TokenLevel | undefined };

export const TOKEN_ACCESS = Symbol("TOKEN_ACCESS");

/** The route belongs to a section; without a level, GET needs read and everything else needs write */
export const TokenSection = (
  section: TokenSectionId,
  level?: TokenLevel,
): ClassDecorator & MethodDecorator =>
  SetMetadata(TOKEN_ACCESS, { kind: "section", section, level } satisfies TokenAccess);

/** Only the owner's browser session: security, sessions, tokens, provider keys, privacy, the owner's data */
export const SessionOnly = (): ClassDecorator & MethodDecorator =>
  SetMetadata(TOKEN_ACCESS, { kind: "session" } satisfies TokenAccess);

export interface TokenGrant {
  permissions: TokenPermissions;
  /** module slugs the token is limited to; empty is all */
  modules: readonly string[];
}

/** Whether the token holds the section at this level, with everything the section is a way into */
export function allows(grant: TokenGrant, section: TokenSectionId, level: TokenLevel): boolean {
  const held = grant.permissions[section];
  if (held === undefined || (level === "write" && held !== "write")) return false;
  const rule = SECTION_RULES[section];
  if (!rule.levels.includes(level)) return false;
  if (rule.allModulesOnly && grant.modules.length > 0) return false;
  return rule.requires(level).every(([other, needed]) => allows(grant, other, needed));
}

/** requested levels a section lacks, or that miss something they depend on */
export function refusedSections(grant: TokenGrant): TokenSectionId[] {
  return TOKEN_SECTIONS.filter((section) => {
    const level = grant.permissions[section];
    return level !== undefined && !allows(grant, section, level);
  });
}

const isSection = (value: string): value is TokenSectionId =>
  TOKEN_SECTIONS.some((section) => section === value);

/** What the database holds, read strictly: an unknown section or level grants nothing */
export function permissionsOf(stored: unknown): TokenPermissions {
  if (typeof stored !== "object" || stored === null) return {};
  const permissions: TokenPermissions = {};
  for (const [section, level] of Object.entries(stored)) {
    if (isSection(section) && (level === "read" || level === "write")) permissions[section] = level;
  }
  return permissions;
}
