import { describe, expect, test } from "bun:test";
import { AMBER, contrast, contrastWarnings } from "../packages/core/src/theme/theme.ts";
import { WIDGET_TOKENS } from "../packages/renderer/src/widgets/tokens.ts";

const css = await Bun.file(`${import.meta.dir}/../packages/ui/src/styles/globals.css`).text();

const MODES = ["dark", "light"] as const;
type Mode = (typeof MODES)[number];

/** The bodies of the rules that open with this selector */
const rules = (selector: string): string[] =>
  css
    .split(`${selector} {`)
    .slice(1)
    .map((rest) => rest.slice(0, rest.indexOf("}")));

const declared = (body: string): Map<string, string> =>
  new Map(
    [...body.matchAll(/--([\w-]+):\s*((?:oklch\([^)]*\))|#[0-9a-f]{6})/gi)].map((found) => [
      found[1] ?? "",
      found[2] ?? "",
    ]),
  );

const TOKENS: Record<Mode, Map<string, string>> = {
  dark: declared(rules(":root")[0] ?? ""),
  light: declared(rules(':root[data-theme="light"]')[0] ?? ""),
};

const encode = (linear: number): number => {
  const value = Math.min(1, Math.max(0, linear));
  return value <= 0.0031308 ? 12.92 * value : 1.055 * value ** (1 / 2.4) - 0.055;
};

const channels = (hex: string): number[] =>
  [1, 3, 5].map((at) => Number.parseInt(hex.slice(at, at + 2), 16));

const toHex = (values: readonly number[]): string =>
  `#${values.map((value) => Math.round(value).toString(16).padStart(2, "0")).join("")}`;

/** A colour of the stylesheet as the opaque hex a screen shows, transparency left aside */
function hexOf(value: string): string {
  if (value.startsWith("#")) return value;
  const [lightness = 0, chroma = 0, hue = 0] = value
    .slice(6)
    .split(/[\s/)]+/)
    .map(Number);
  const a = chroma * Math.cos((hue * Math.PI) / 180);
  const b = chroma * Math.sin((hue * Math.PI) / 180);
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return toHex(
    [
      4.0767416613 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
    ].map((linear) => 255 * encode(linear)),
  );
}

const token = (mode: Mode, name: string): string => {
  const value = TOKENS[mode].get(name);
  if (value === undefined) throw new Error(`No --${name} in the ${mode} look`);
  return hexOf(value);
};

/** What a translucent fill of `color` leaves on a surface, mixed in sRGB as a browser does */
const filled = (color: string, share: number, surface: string): string => {
  const under = channels(surface);
  return toHex(channels(color).map((value, at) => value * share + (under[at] ?? 0) * (1 - share)));
};

const surfaces = (mode: Mode): string[] =>
  ["bg", "surface-solid", "surface-warm"].map((name) => token(mode, name));

const worstOnFill = (mode: Mode, color: string, share: number): number =>
  Math.min(...surfaces(mode).map((surface) => contrast(color, filled(color, share, surface))));

describe("contrast of Amber", () => {
  test("the dark danger reads as text on its 15% fill, on every surface", () => {
    expect(worstOnFill("dark", token("dark", "danger"), 0.15)).toBeGreaterThanOrEqual(4.5);
  });

  test("the light meta reads as text on every surface and on its own badge", () => {
    const meta = token("light", "meta");
    for (const surface of surfaces("light"))
      expect(contrast(meta, surface)).toBeGreaterThanOrEqual(4.5);
    expect(
      contrast(meta, filled(meta, 0.14, token("light", "surface-solid"))),
    ).toBeGreaterThanOrEqual(4.5);
  });

  test("meta stays quieter than muted", () => {
    for (const mode of MODES) {
      const surface = token(mode, "surface-solid");
      expect(contrast(token(mode, "meta"), surface)).toBeLessThan(
        contrast(token(mode, "muted"), surface),
      );
    }
  });

  test("the icon of every module tile reads on its 16% backing", () => {
    const poor = MODES.flatMap((mode) =>
      [...TOKENS[mode].keys()]
        .filter((name) => name.startsWith("tile-"))
        .map((name) => ({ mode, name, ratio: worstOnFill(mode, token(mode, name), 0.16) }))
        .filter(({ ratio }) => ratio < 3),
    );
    expect(TOKENS.light.has("tile-work")).toBe(true);
    expect(poor).toEqual([]);
  });

  test("both ways into the light look declare the same colours", () => {
    const [bySystem] = rules(':root:not([data-theme="dark"])');
    expect(declared(bySystem ?? "")).toEqual(TOKENS.light);
  });

  test("the theme of the core and the widgets of Telegram repeat the stylesheet", () => {
    const same = [
      ["bg", "bg"],
      ["fg", "fg"],
      ["muted", "muted"],
      ["meta", "meta"],
      ["accent", "accent"],
      ["accentOn", "accent-on"],
      ["accentText", "accent-text"],
      ["success", "success"],
      ["warn", "warn"],
      ["danger", "danger"],
    ] as const;
    const apart = MODES.flatMap((mode) =>
      same.flatMap(([key, name]) => {
        const written = channels(AMBER[mode][key]);
        const shown = channels(token(mode, name));
        // the hex of the design source and its rounded OKLCH differ by a few steps
        const far = written.some((value, at) => Math.abs(value - (shown[at] ?? 0)) > 3);
        return far ? [{ mode, name, written: AMBER[mode][key], shown: token(mode, name) }] : [];
      }),
    );
    expect(apart).toEqual([]);
    for (const mode of MODES) {
      expect(WIDGET_TOKENS[mode].faint).toBe(AMBER[mode].meta);
      expect(WIDGET_TOKENS[mode].down).toBe(AMBER[mode].danger);
    }
    expect(contrastWarnings(AMBER)).toEqual([]);
  });
});
