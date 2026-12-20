/** flat hex because the widget runtime has no OKLCH, color-mix or alpha blur */
export const WIDGET_TOKENS = {
  dark: {
    bg: "#0a0a0b",
    surface: "#16161a",
    surface2: "#222228",
    border: "rgba(255,255,255,.09)",
    fg: "#f4f1ea",
    muted: "#aaa79f",
    faint: "#78756d",
    accent: "#f5a623",
    accentOn: "#1a1100",
    accentText: "#ffc258",
    up: "#3ec873",
    deg: "#ff8a3d",
    down: "#ff6f73",
    mnt: "#58a5e4",
    tg: "#32b3e6",
  },
  light: {
    bg: "#f7f6f2",
    surface: "#ffffff",
    surface2: "#efede7",
    border: "rgba(28,26,21,.1)",
    fg: "#1c1a15",
    muted: "#5f5b52",
    faint: "#6f695e",
    accent: "#e8960e",
    accentOn: "#1a1100",
    accentText: "#9a5800",
    up: "#0b763b",
    deg: "#b43c0b",
    down: "#c21f2a",
    mnt: "#2a6ca3",
    tg: "#0a6d9e",
  },
} as const;

type TokenSet = Record<keyof (typeof WIDGET_TOKENS)["dark"], string>;

/** The colours of the owner's theme a widget uses, as hex; the same names as the theme tokens of the core */
export interface WidgetColors {
  bg: string;
  surface: string;
  surfaceWarm: string;
  border: string;
  fg: string;
  muted: string;
  meta: string;
  accent: string;
  accentOn: string;
  accentText: string;
  success: string;
  warn: string;
  danger: string;
}

export interface WidgetTheme {
  dark: WidgetColors;
  light: WidgetColors;
}

// the widget runtime may not read #rrggbbaa, rgba is safe everywhere
function rgba(hex: string): string {
  if (hex.length !== 9) return hex;
  const [r, g, b, a] = [1, 3, 5, 7].map((at) => Number.parseInt(hex.slice(at, at + 2), 16));
  return `rgba(${r},${g},${b},${Math.round(((a ?? 255) / 255) * 100) / 100})`;
}

const fromTheme = (colors: WidgetColors, base: TokenSet): TokenSet => ({
  ...base,
  bg: colors.bg,
  surface: colors.surface,
  surface2: colors.surfaceWarm,
  border: rgba(colors.border),
  fg: colors.fg,
  muted: colors.muted,
  faint: colors.meta,
  accent: colors.accent,
  accentOn: colors.accentOn,
  accentText: colors.accentText,
  up: colors.success,
  deg: colors.warn,
  down: colors.danger,
});

const vars = (tokens: TokenSet): string =>
  `--bg:${tokens.bg};--sf:${tokens.surface};--s2:${tokens.surface2};--ln:${tokens.border};--fg:${tokens.fg};--mu:${tokens.muted};--fa:${tokens.faint};--ac:${tokens.accent};--on:${tokens.accentOn};--at:${tokens.accentText};--up:${tokens.up};--deg:${tokens.deg};--down:${tokens.down};--mnt:${tokens.mnt}`;

/** dark by default since the Bot API may not pass the client theme, Amber without a theme of the owner */
export function themeCss(theme?: WidgetTheme): string {
  const dark = theme ? fromTheme(theme.dark, WIDGET_TOKENS.dark) : WIDGET_TOKENS.dark;
  const light = theme ? fromTheme(theme.light, WIDGET_TOKENS.light) : WIDGET_TOKENS.light;
  return `:root{${vars(dark)}}.lt{${vars(light)}}`;
}
