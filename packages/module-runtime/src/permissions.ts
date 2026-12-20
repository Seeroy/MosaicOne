import type { Manifest } from "@mosaic/sdk";

/** above this many tokens a day a module's AI budget counts as large */
const LARGE_AI_BUDGET = 100_000;

/** Stable keys of the permission kinds; the interface has a label for each of them */
export const PERMISSION_IDS = [
  "network",
  "web",
  "secrets",
  "vault",
  "attachments",
  "oauth",
  "ai",
  "aiProvider",
  "scheduler",
  "artifacts",
  "notify",
  "notifyUrgent",
  "events",
  "modules",
  "telegramInbox",
  "memory",
  "calendar",
  "calendarWrite",
  "shares",
] as const;

type PermissionId = (typeof PERMISSION_IDS)[number];

export interface PermissionGrant {
  id: PermissionId;
  /** hosts, scopes or roles that the grant covers; empty for a plain flag */
  items: string[];
  /** the consent screen marks it "elevated risk" */
  elevated: boolean;
  /** tokens a day for `ai`, null for every other kind */
  limit: number | null;
}

/** only granted permissions are listed */
export function describePermissions(
  permissions: Manifest["permissions"],
  shares: Manifest["shares"] = [],
): PermissionGrant[] {
  const grants: PermissionGrant[] = [];
  const add = (
    id: PermissionId,
    items: string[],
    elevated: boolean,
    limit: number | null = null,
  ): void => {
    grants.push({ id, items, elevated, limit });
  };
  if (permissions.network.length > 0) add("network", permissions.network, true);
  if (permissions.web) add("web", [], false);
  if (permissions.secrets.length > 0) add("secrets", permissions.secrets, false);
  if (permissions.vault) add("vault", [], false);
  if (permissions.attachments) add("attachments", [], true);
  if (permissions.oauth.length > 0) add("oauth", permissions.oauth, true);
  if (permissions.ai) {
    add(
      "ai",
      [...permissions.ai.roles],
      permissions.ai.dailyTokens > LARGE_AI_BUDGET,
      permissions.ai.dailyTokens,
    );
  }
  if (permissions.aiProvider) add("aiProvider", [], true);
  if (permissions.scheduler) add("scheduler", [], false);
  if (permissions.artifacts) add("artifacts", [], false);
  if (permissions.notify) add("notify", [], false);
  if (permissions.notifyUrgent) add("notifyUrgent", [], true);
  if (permissions.events.subscribe.length > 0) {
    add("events", permissions.events.subscribe, false);
  }
  if (permissions.modules.call.length > 0) add("modules", permissions.modules.call, false);
  if (permissions.telegram.inbox) add("telegramInbox", [], true);
  if (permissions.memory.shared !== "none") {
    add("memory", [permissions.memory.shared], permissions.memory.shared === "write");
  }
  if (permissions.calendar.read) add("calendar", [], false);
  if (permissions.calendar.write) add("calendarWrite", [], true);
  // one item per table, so a table added to a kind counts as asking for more
  const shown = shares.flatMap(({ kind, root, members }) =>
    [root, ...members].map(({ table }) => `${kind}: ${table}`),
  );
  if (shown.length > 0) add("shares", shown, false);
  return grants;
}

export interface PermissionReview extends PermissionGrant {
  /** not asked for by the installed version, or asking for more than it did */
  added: boolean;
}

export interface ManifestReview {
  permissions: PermissionReview[];
  /** what the installed version asked for and this one gives up */
  removed: PermissionGrant[];
  /** the package carries React screens, which run in the owner's browser session */
  ownScreens: boolean;
}

const MEMORY_RANK = { none: 0, read: 1, write: 2 } as const;

/** a smaller AI budget or a narrower memory right changes the items without asking for more */
function asksMore(
  grant: PermissionGrant,
  old: PermissionGrant,
  next: Manifest["permissions"],
  installed: Manifest["permissions"],
): boolean {
  if (grant.id === "memory") {
    return MEMORY_RANK[next.memory.shared] > MEMORY_RANK[installed.memory.shared];
  }
  if (grant.id === "ai" && next.ai && installed.ai) {
    const before = installed.ai;
    return (
      next.ai.dailyTokens > before.dailyTokens ||
      next.ai.roles.some((role) => !before.roles.includes(role))
    );
  }
  return grant.items.some((item) => !old.items.includes(item));
}

/** What the owner reads before installing: the rights of a build against the installed one */
export function reviewPermissions(next: Manifest, installed: Manifest | undefined): ManifestReview {
  const before = installed ? describePermissions(installed.permissions, installed.shares) : [];
  const after = describePermissions(next.permissions, next.shares);
  return {
    permissions: after.map((grant) => {
      const old = before.find((item) => item.id === grant.id);
      const added =
        !old || !installed || asksMore(grant, old, next.permissions, installed.permissions);
      return { ...grant, added };
    }),
    removed: before.filter((grant) => !after.some((item) => item.id === grant.id)),
    ownScreens: next.frontend?.entry !== undefined,
  };
}

/** the rights an update would gain over the version it replaces */
export const widenedPermissions = (next: Manifest, installed: Manifest): PermissionId[] =>
  reviewPermissions(next, installed)
    .permissions.filter((grant) => grant.added)
    .map((grant) => grant.id);
