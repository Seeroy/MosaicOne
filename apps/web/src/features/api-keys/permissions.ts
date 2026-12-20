import type { ApiTokenSectionList, CreateApiToken } from "@mosaic/api-client";

export type Section = ApiTokenSectionList["sections"][number];
export type SectionId = Section["id"];
export type Level = Section["levels"][number];
export type Permissions = CreateApiToken["permissions"];

const needsOf = (section: Section, level: Level): Section["requires"][number]["needs"] =>
  section.requires.find((item) => item.level === level)?.needs ?? [];

/** write includes read */
export const holds = (permissions: Permissions, id: SectionId, level: Level): boolean =>
  level === "read" ? permissions[id] !== undefined : permissions[id] === "write";

export const available = (section: Section, limited: boolean): boolean =>
  !(limited && section.allModulesOnly);

/** Also ticks everything the server requires */
export function grant(
  sections: readonly Section[],
  permissions: Permissions,
  id: SectionId,
  level: Level,
): Permissions {
  const section = sections.find((item) => item.id === id);
  if (!section?.levels.includes(level) || holds(permissions, id, level)) return permissions;
  let next: Permissions = { ...permissions, [id]: level };
  for (const need of needsOf(section, level)) {
    next = grant(sections, next, need.section, need.level);
  }
  return next;
}

/** Lowers whatever lost its requirement until the server accepts the grant */
function prune(
  sections: readonly Section[],
  permissions: Permissions,
  limited: boolean,
): Permissions {
  const next: Permissions = { ...permissions };
  let changed = true;
  while (changed) {
    changed = false;
    for (const section of sections) {
      const level = next[section.id];
      if (level === undefined) continue;
      const works = (at: Level): boolean =>
        available(section, limited) &&
        needsOf(section, at).every((need) => holds(next, need.section, need.level));
      if (works(level)) continue;
      if (level === "write" && works("read")) next[section.id] = "read";
      else delete next[section.id];
      changed = true;
    }
  }
  return next;
}

export function revoke(
  sections: readonly Section[],
  permissions: Permissions,
  id: SectionId,
  level: Level,
  limited: boolean,
): Permissions {
  const next: Permissions = { ...permissions };
  if (level === "write" && sections.find((item) => item.id === id)?.levels.includes("read")) {
    next[id] = "read";
  } else delete next[id];
  return prune(sections, next, limited);
}

/** What stays when the token is limited to some modules */
export const limit = (sections: readonly Section[], permissions: Permissions): Permissions =>
  prune(sections, permissions, true);

export function setColumn(
  sections: readonly Section[],
  permissions: Permissions,
  level: Level,
  on: boolean,
  limited: boolean,
): Permissions {
  let next = permissions;
  for (const section of sections) {
    if (!available(section, limited) || !section.levels.includes(level)) continue;
    next = on
      ? grant(sections, next, section.id, level)
      : holds(next, section.id, level)
        ? revoke(sections, next, section.id, level, limited)
        : next;
  }
  return next;
}

export const columnChecked = (
  sections: readonly Section[],
  permissions: Permissions,
  level: Level,
  limited: boolean,
): boolean => {
  const column = sections.filter(
    (section) => available(section, limited) && section.levels.includes(level),
  );
  return column.length > 0 && column.every((section) => holds(permissions, section.id, level));
};
