import { z } from "zod";

// only hex gets through, which is what makes writing the values into a stylesheet safe
const Color = z.string().regex(/^#(?:[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/, "A colour like #16161a");

const SERIES_COUNT = 7;

const Palette = z.object({
  bg: Color,
  surface: Color,
  surfaceWarm: Color,
  fg: Color,
  muted: Color,
  meta: Color,
  border: Color,
  accent: Color,
  accentOn: Color,
  accentText: Color,
  success: Color,
  warn: Color,
  danger: Color,
  /** the colour of shadows, its alpha is how dense the shadow of a card is */
  shadow: Color,
  /** the colours telling categories apart, in their order; the built-in ones when left out */
  // a refine, not a length: the client generator turns a fixed length into a tuple its own validator misses
  series: z
    .array(Color)
    .refine((colors) => colors.length === SERIES_COUNT, `${SERIES_COUNT} colours`)
    .optional(),
});

// letters, digits and spaces only: the name goes into CSS between quotes
const Family = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9 ]{0,59}$/, "The name of a font family");

const radius = z.number().int().min(0).max(32);

// 1 is the size of the shadows of Amber, 0 makes the surface flat
const depth = z.number().min(0).max(2);

export const ThemeTokensSchema = z
  .object({
    dark: Palette,
    light: Palette,
    radius: z.object({ card: radius, control: radius, small: radius }),
    /** how far the shadows reach: cards, and the layers that float over them */
    shadows: z.object({ card: depth, raised: depth }),
    /** how strong the aurora behind the screens is, 0 switches it off */
    aurora: z.number().min(0).max(0.5),
    /** families of Google Fonts for the interface and for code; the built-in ones when left out */
    fonts: z.object({ sans: Family.optional(), mono: Family.optional() }).optional(),
  })
  .meta({ id: "ThemeTokens" });

export type ThemeTokens = z.output<typeof ThemeTokensSchema>;
export type ThemePalette = z.output<typeof Palette>;

/** must match packages/ui/src/styles/globals.css (GUIDELINES 2) */
export const AMBER: ThemeTokens = {
  dark: {
    bg: "#0a0a0b",
    surface: "#16161a",
    surfaceWarm: "#24242a",
    fg: "#f4f1ea",
    muted: "#aaa79f",
    meta: "#78756d",
    border: "#ffffff17",
    accent: "#f5a623",
    accentOn: "#1a1100",
    accentText: "#ffc258",
    success: "#3ec873",
    warn: "#ff8a3d",
    danger: "#ff6f73",
    shadow: "#000000",
    series: ["#4c94ec", "#c24d5d", "#13b5a3", "#8e71d6", "#a0a512", "#d974ba", "#33903c"],
  },
  light: {
    bg: "#f7f6f2",
    surface: "#ffffff",
    surfaceWarm: "#efede7",
    fg: "#1c1a15",
    muted: "#5f5b52",
    meta: "#6f695e",
    border: "#1c1a151a",
    accent: "#e8960e",
    accentOn: "#1a1100",
    accentText: "#9a5800",
    success: "#0b763b",
    warn: "#b43c0b",
    danger: "#c21f2a",
    shadow: "#1c1a1559",
    series: ["#4990e8", "#a73447", "#11a594", "#6b4cae", "#656902", "#b25196", "#107823"],
  },
  radius: { card: 22, control: 14, small: 10 },
  shadows: { card: 1, raised: 1 },
  aurora: 0.22,
};

const channel = (value: number): number =>
  value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;

function luminance(hex: string): number {
  const [r = 0, g = 0, b = 0] = [1, 3, 5].map((at) =>
    channel(Number.parseInt(hex.slice(at, at + 2), 16) / 255),
  );
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** The WCAG contrast of two colours, transparency left aside */
export function contrast(a: string, b: string): number {
  const [high, low] = [luminance(a), luminance(b)].toSorted((x, y) => y - x);
  return ((high ?? 0) + 0.05) / ((low ?? 0) + 0.05);
}

const READABLE = [
  ["fg", "bg"],
  ["fg", "surface"],
  ["muted", "surface"],
  ["accentOn", "accent"],
  ["accentText", "surface"],
] as const satisfies readonly (readonly [keyof ThemePalette, keyof ThemePalette])[];

export const ThemeWarningSchema = z
  .object({
    mode: z.enum(["dark", "light"]),
    text: z.string(),
    background: z.string(),
    ratio: z.number(),
  })
  .meta({ id: "ThemeWarning" });

export type ThemeWarning = z.output<typeof ThemeWarningSchema>;

/** The pairs of text and background below WCAG AA for ordinary text, 4.5:1 */
export function contrastWarnings(tokens: ThemeTokens): ThemeWarning[] {
  return (["dark", "light"] as const).flatMap((mode) =>
    READABLE.flatMap(([text, background]) => {
      const ratio = contrast(tokens[mode][text], tokens[mode][background]);
      return ratio < 4.5 ? [{ mode, text, background, ratio: Math.round(ratio * 100) / 100 }] : [];
    }),
  );
}

/** Moves a hard-to-read text towards white or black until it passes, whichever side the background asks for */
function readableOn(text: string, backgrounds: readonly string[]): string {
  const worst = (color: string): number =>
    Math.min(...backgrounds.map((bg) => contrast(color, bg)));
  if (worst(text) >= 4.5) return text;
  const end = worst("#ffffff") >= worst("#000000") ? 255 : 0;
  const from = [1, 3, 5].map((at) => Number.parseInt(text.slice(at, at + 2), 16));
  for (let step = 1; step <= 20; step += 1) {
    const color = `#${from
      .map((value) =>
        Math.round(value + ((end - value) * step) / 20)
          .toString(16)
          .padStart(2, "0"),
      )
      .join("")}`;
    if (worst(color) >= 4.5) return color;
  }
  return end === 255 ? "#ffffff" : "#000000";
}

const readablePalette = (palette: ThemePalette): ThemePalette => ({
  ...palette,
  fg: readableOn(palette.fg, [palette.bg, palette.surface]),
  muted: readableOn(palette.muted, [palette.surface]),
  accentOn: readableOn(palette.accentOn, [palette.accent]),
  accentText: readableOn(palette.accentText, [palette.surface]),
});

/** fixes the texts that fail WCAG AA */
export const readableTheme = (tokens: ThemeTokens): ThemeTokens => ({
  ...tokens,
  dark: readablePalette(tokens.dark),
  light: readablePalette(tokens.light),
});

/** A change of some tokens of a theme, the rest stays */
export const ThemePatchSchema = z.object({
  dark: Palette.partial().optional(),
  light: Palette.partial().optional(),
  radius: z.object({ card: radius, control: radius, small: radius }).partial().optional(),
  shadows: z.object({ card: depth, raised: depth }).partial().optional(),
  aurora: z.number().min(0).max(0.5).optional(),
  /** a family of Google Fonts, or null for the built-in one */
  fonts: z
    .object({ sans: Family.nullable().optional(), mono: Family.nullable().optional() })
    .optional(),
});

type FontPatch = string | null | undefined;
const fontOf = (asked: FontPatch, current: string | undefined): string | undefined =>
  asked === undefined ? current : (asked ?? undefined);

export function patchTheme(
  tokens: ThemeTokens,
  patch: z.output<typeof ThemePatchSchema>,
): ThemeTokens {
  const sans = fontOf(patch.fonts?.sans, tokens.fonts?.sans);
  const mono = fontOf(patch.fonts?.mono, tokens.fonts?.mono);
  return ThemeTokensSchema.parse({
    dark: { ...tokens.dark, ...patch.dark },
    light: { ...tokens.light, ...patch.light },
    radius: { ...tokens.radius, ...patch.radius },
    shadows: { ...tokens.shadows, ...patch.shadows },
    aurora: patch.aurora ?? tokens.aurora,
    fonts: { ...(sans !== undefined && { sans }), ...(mono !== undefined && { mono }) },
  });
}

const mix = (color: string, percent: number, other = "transparent"): string =>
  `color-mix(in oklab, ${color} ${percent}%, ${other})`;

/** A shadow of Amber with its lengths scaled, a scale of 0 leaves nothing to see */
const drop = (scale: number, lengths: readonly number[], color: string): string =>
  `${lengths.map((length) => `${Math.round(length * scale * 10) / 10}px`).join(" ")} ${color}`;

/** The shadows of one look: the geometry of Amber scaled by the depth, in the colour of the palette */
function elevations(
  palette: ThemePalette,
  mode: "dark" | "light",
  depths: ThemeTokens["shadows"],
): [string, string][] {
  const pale = mode === "light";
  const solid = palette.shadow.slice(0, 7);
  const { card, raised } = depths;
  const shine = Math.round((pale ? 80 : 7) * Math.min(card, 1) * 10) / 10;
  return [
    [
      "--elev-card",
      `inset 0 1px 0 ${mix("white", shine)}, ${drop(card, pale ? [0, 16, 36, -24] : [0, 20, 44, -22], palette.shadow)}`,
    ],
    [
      "--elev-raised",
      `${drop(raised, [0, 16, 40, 0], mix(solid, 50))}, 0 0 0 1px var(--border-strong)`,
    ],
    [
      "--elev-low",
      `${drop(card, [0, 1, 3, 0], mix(solid, 10))}, ${drop(card, [0, 1, 2, -1], mix(solid, 10))}`,
    ],
    [
      "--elev-float",
      `${drop(raised, [0, 4, 6, -1], mix(solid, 10))}, ${drop(raised, [0, 2, 4, -2], mix(solid, 10))}`,
    ],
  ];
}

function declarations(
  palette: ThemePalette,
  mode: "dark" | "light",
  depths: ThemeTokens["shadows"],
): string {
  const pale = mode === "light";
  const accent = palette.accent;
  return [
    ["--bg", palette.bg],
    ["--surface", mix(palette.surface, 86)],
    ["--surface-solid", palette.surface],
    ["--surface-warm", palette.surfaceWarm],
    ["--fg", palette.fg],
    ["--muted", palette.muted],
    ["--meta", palette.meta],
    ["--border", palette.border],
    ["--border-strong", mix(palette.fg, 20)],
    ["--track", mix(palette.fg, pale ? 8 : 10)],
    ["--accent", accent],
    ["--accent-on", palette.accentOn],
    ["--accent-hover", mix(accent, 85, pale ? "black" : "white")],
    ["--accent-active", mix(accent, 88, "black")],
    ["--accent-text", palette.accentText],
    ["--accent-soft", mix(accent, pale ? 14 : 16)],
    ["--success", palette.success],
    ["--warn", palette.warn],
    ["--danger", palette.danger],
    ...(palette.series ?? []).map((color, at) => [`--series-${at + 1}`, color]),
    ["--elev-glow", `0 0 30px -4px ${mix(accent, 55)}`],
    ...elevations(palette, mode, depths),
    [
      "--card-img",
      `radial-gradient(120% 90% at 100% 0%, ${mix(accent, pale ? 14 : 12)}, transparent 60%)`,
    ],
    ["--aurora-1", accent],
    ["--aurora-3", mix(accent, 70, "black")],
  ]
    .map(([name, value]) => `${name}:${value}`)
    .join(";");
}

/** selectors must outweigh the built-in Amber wherever the sheet lands */
export function themeCss(tokens: ThemeTokens): string {
  const dark = declarations(tokens.dark, "dark", tokens.shadows);
  const light = declarations(tokens.light, "light", tokens.shadows);
  const { card, control, small } = tokens.radius;
  const { sans, mono } = tokens.fonts ?? {};
  const fonts = [
    ...(sans === undefined ? [] : [`--font-theme-sans:'${sans}'`]),
    ...(mono === undefined ? [] : [`--font-theme-mono:'${mono}'`]),
  ].map((line) => `;${line}`);
  return [
    `html:root{${dark};--r-card:${card}px;--r-control:${control}px;--r-small:${small}px;--aurora-opacity:${tokens.aurora}${fonts.join("")}}`,
    `@media (prefers-color-scheme: light){html:root:not([data-theme="dark"]){${light}}}`,
    `html:root[data-theme="light"]{${light}}`,
  ].join("\n");
}
