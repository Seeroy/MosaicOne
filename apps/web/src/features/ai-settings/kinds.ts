import type { AiProviderKind } from "@mosaic/api-client";

export type KindView = Pick<
  AiProviderKind,
  | "kind"
  | "label"
  | "baseUrl"
  | "editableUrl"
  | "keysUrl"
  | "options"
  | "params"
  | "group"
  | "keyOptional"
  | "privateAddress"
  | "source"
>;

const GROUP_ORDER = [
  "russia",
  "abroad",
  "local",
  "custom",
  "other",
] as const satisfies ReadonlyArray<KindView["group"]>;

/** Sorted by group, each group keeps the server order */
export const byGroup = (kinds: readonly KindView[]): KindView[] =>
  kinds.toSorted((a, b) => GROUP_ORDER.indexOf(a.group) - GROUP_ORDER.indexOf(b.group));
