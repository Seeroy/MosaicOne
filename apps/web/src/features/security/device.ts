// order matters: Edge and Opera also say "Chrome", Chrome also says "Safari"
const BROWSERS: readonly (readonly [RegExp, string])[] = [
  [/Edg(e|A|iOS)?\//, "Edge"],
  [/OPR\//, "Opera"],
  [/YaBrowser\//, "Yandex Browser"],
  [/Firefox\/|FxiOS\//, "Firefox"],
  [/Chrome\/|CriOS\//, "Chrome"],
  [/Safari\//, "Safari"],
];

const SYSTEMS: readonly (readonly [RegExp, string])[] = [
  [/iPhone/, "iPhone"],
  [/iPad/, "iPad"],
  [/Android/, "Android"],
  [/Windows/, "Windows"],
  [/Mac OS X|Macintosh/, "macOS"],
  [/Linux|X11/, "Linux"],
];

const match = (table: readonly (readonly [RegExp, string])[], text: string): string | undefined =>
  table.find(([pattern]) => pattern.test(text))?.[1];

/** An unknown user agent is shown as is */
export function describeDevice(userAgent: string | null): string | null {
  if (!userAgent) return null;
  const parts = [match(BROWSERS, userAgent), match(SYSTEMS, userAgent)].filter(
    (part) => part !== undefined,
  );
  return parts.length > 0 ? parts.join(" · ") : userAgent.slice(0, 60);
}

export const isPhone = (userAgent: string | null): boolean =>
  userAgent !== null && /iPhone|Android.*Mobile/.test(userAgent);
