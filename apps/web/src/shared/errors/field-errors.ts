import type { Problem } from "@/shared/api/problem";

/** Matches problem+json paths (the field name by default) and codes */
export type FieldRules<Field extends string> = Readonly<
  Record<Field, { paths?: readonly string[]; codes?: readonly string[] }>
>;

type Refusal = "path" | "code";

export interface Refused<Field extends string> {
  fields: Partial<Record<Field, Refusal>>;
  /** the fields say all there is to say, so nothing is left for a notice */
  claimed: boolean;
}

// `fallbacks.0` belongs to the field `fallbacks`
const within = (path: string, root: string): boolean =>
  path === root || path.startsWith(`${root}.`);

export function refusedFields<Field extends string>(
  problem: Problem | null,
  rules: FieldRules<Field>,
): Refused<Field> {
  const fields: Partial<Record<Field, Refusal>> = {};
  if (!problem) return { fields, claimed: false };
  const paths = (problem.errors ?? []).map((item) => item.path);
  const explained = new Set<string>();
  let byCode = false;
  for (const name in rules) {
    const rule = rules[name];
    if (rule.codes?.includes(problem.code)) {
      fields[name] = "code";
      byCode = true;
      continue;
    }
    const mine = paths.filter((path) => (rule.paths ?? [name]).some((root) => within(path, root)));
    if (mine.length === 0) continue;
    fields[name] = "path";
    for (const path of mine) explained.add(path);
  }
  return {
    fields,
    claimed: byCode || (paths.length > 0 && paths.every((path) => explained.has(path))),
  };
}
