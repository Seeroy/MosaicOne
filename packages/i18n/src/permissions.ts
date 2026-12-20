import { format } from "./format.ts";
import type { Locale, Messages } from "./index.ts";

/** the part of the messages of one locale that explains module permissions */
export type PermissionTexts = Messages["modules"]["permissions"];

/** A permission as the API describes it: the kind, what it covers, and the daily AI budget */
export interface DescribedPermission {
  id: string;
  items: readonly string[];
  limit?: number | null | undefined;
}

export interface PermissionWording {
  /** the short name of the right */
  title: string;
  /** what the module can do with it, in plain words */
  detail: string;
  /** what exactly it covers: hosts, keys, modules, AI roles; listed in full */
  scope: string[];
}

const textOf = (table: object, key: string): unknown =>
  Object.entries(table).find(([name]) => name === key)?.[1];

/** null for a kind without a translation, so a new right cannot reach the screen unexplained */
export function permissionWording(
  texts: PermissionTexts,
  locale: Locale,
  permission: DescribedPermission,
): PermissionWording | null {
  const title = textOf(texts.kinds, permission.id);
  const explained = textOf(texts.explain, permission.id);
  if (typeof title !== "string" || explained === undefined) return null;
  if (permission.id === "memory") {
    const level = textOf(texts.explain.memory, permission.items[0] ?? "");
    return typeof level === "string" ? { title, detail: level, scope: [] } : null;
  }
  if (typeof explained !== "string") return null;
  if (permission.id === "ai") {
    const limit = new Intl.NumberFormat(locale).format(permission.limit ?? 0);
    const scope = permission.items.map((role) => {
      const name = textOf(texts.roles, role);
      return typeof name === "string" ? name : role;
    });
    return { title, detail: format(explained, { limit }), scope };
  }
  return { title, detail: explained, scope: [...permission.items] };
}
