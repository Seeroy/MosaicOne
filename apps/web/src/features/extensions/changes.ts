/** A string sets, null forgets, a missing key keeps */
export type Draft = Readonly<Record<string, string | null>>;

/** An untouched or emptied input keeps the stored key */
export const changedValues = (draft: Draft): Record<string, string | null> =>
  Object.fromEntries(Object.entries(draft).filter(([, value]) => value !== ""));

export interface Pair {
  id: number;
  name: string;
  value: string;
}

export const namedPairs = (pairs: readonly Pair[]): Array<{ name: string; value: string }> =>
  pairs
    .filter((pair) => pair.name.trim() !== "")
    .map((pair) => ({ name: pair.name.trim(), value: pair.value }));
