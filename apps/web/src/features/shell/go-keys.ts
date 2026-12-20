export type GoTarget = "/" | "/chat" | "/calendar" | "/calendar?view=day";

// physical key codes, so it works with a Russian layout
const TARGETS: Partial<Record<string, GoTarget>> = {
  KeyH: "/",
  KeyC: "/chat",
  KeyL: "/calendar",
  KeyT: "/calendar?view=day",
};

export const goTargetOf = (code: string): GoTarget | null => TARGETS[code] ?? null;
