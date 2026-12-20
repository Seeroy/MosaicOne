/** The categorical colours of the theme; their order keeps neighbours apart for colour-blind eyes */
export const SERIES = [1, 2, 3, 4, 5, 6, 7] as const;

export type SeriesTone = (typeof SERIES)[number];

// whole class names, so that Tailwind finds them
export const SERIES_TONE: Record<SeriesTone, string> = {
  1: "[--tone:var(--series-1)]",
  2: "[--tone:var(--series-2)]",
  3: "[--tone:var(--series-3)]",
  4: "[--tone:var(--series-4)]",
  5: "[--tone:var(--series-5)]",
  6: "[--tone:var(--series-6)]",
  7: "[--tone:var(--series-7)]",
};

/** The same key always gets the same colour, whatever else is on the screen */
export function seriesTone(key: string): SeriesTone {
  let hash = 0;
  for (const symbol of key) hash = (hash * 31 + (symbol.codePointAt(0) ?? 0)) % 1_000_003;
  return SERIES[hash % SERIES.length] ?? 1;
}

/** The colour as a CSS value, for charts that take no class */
export const seriesColor = (tone: SeriesTone): string => `var(--series-${tone})`;
