export interface ScreenMatch<Screen> {
  screen: Screen;
  params: Record<string, string>;
}

const segmentsOf = (path: string): string[] => path.split("/").filter((part) => part !== "");

const decoded = (segment: string): string => {
  try {
    return decodeURIComponent(segment);
  } catch {
    return segment;
  }
};

/** A literal segment wins over `:param` */
export function matchScreen<Screen extends { path: string }>(
  screens: readonly Screen[],
  segments: readonly string[],
): ScreenMatch<Screen> | null {
  let best: (ScreenMatch<Screen> & { rank: string }) | null = null;
  for (const screen of screens) {
    const pattern = segmentsOf(screen.path);
    if (pattern.length !== segments.length) continue;
    const params: Record<string, string> = {};
    let rank = "";
    const fits = pattern.every((part, index) => {
      const value = decoded(segments[index] ?? "");
      if (!part.startsWith(":")) {
        rank += "1";
        return part === value;
      }
      rank += "0";
      params[part.slice(1)] = value;
      return true;
    });
    if (fits && (best === null || rank > best.rank)) best = { screen, params, rank };
  }
  return best === null ? null : { screen: best.screen, params: best.params };
}
