import { describe, expect, test } from "bun:test";
import {
  AMBER,
  contrast,
  contrastWarnings,
  patchTheme,
  readableTheme,
  ThemeTokensSchema,
  themeCss,
} from "./theme.ts";

describe("theme", () => {
  test("black on white is the widest contrast", () => {
    expect(Math.round(contrast("#000000", "#ffffff"))).toBe(21);
  });

  test("a pale text is reported with its pair and mode", () => {
    const faded = { ...AMBER, dark: { ...AMBER.dark, fg: "#222222" } };
    expect(contrastWarnings(faded)).toContainEqual(
      expect.objectContaining({ mode: "dark", text: "fg", background: "bg" }),
    );
  });

  test("a hard-to-read theme is corrected until it passes, a good one stays", () => {
    const faded = patchTheme(AMBER, { dark: { fg: "#222222", accentOn: "#f0a020" } });
    expect(contrastWarnings(readableTheme(faded))).toEqual([]);
    expect(readableTheme(AMBER)).toEqual(AMBER);
  });

  test("a patch sets a font, keeps the other and null goes back to the built-in one", () => {
    const withSans = patchTheme(AMBER, { fonts: { sans: "Comfortaa" } });
    expect(withSans.fonts).toEqual({ sans: "Comfortaa" });
    const both = patchTheme(withSans, { fonts: { mono: "JetBrains Mono" } });
    expect(both.fonts).toEqual({ sans: "Comfortaa", mono: "JetBrains Mono" });
    expect(patchTheme(both, { fonts: { sans: null } }).fonts).toEqual({ mono: "JetBrains Mono" });
  });

  test("the shadows of a copy of Amber are the built-in ones", () => {
    const css = themeCss(AMBER);
    expect(css).toContain(
      "--elev-card:inset 0 1px 0 color-mix(in oklab, white 7%, transparent), 0px 20px 44px -22px #000000",
    );
    expect(css).toContain("0px 16px 36px -24px #1c1a1559");
  });

  test("a flat theme drops every shadow and keeps the ring of floating layers", () => {
    const flat = patchTheme(AMBER, { shadows: { card: 0, raised: 0 } });
    expect(flat.shadows).toEqual({ card: 0, raised: 0 });
    const css = themeCss(flat);
    expect(css).toContain(
      "--elev-card:inset 0 1px 0 color-mix(in oklab, white 0%, transparent), 0px 0px 0px 0px #000000",
    );
    expect(css).toContain("0 0 0 1px var(--border-strong)");
    expect(css).not.toContain("20px 44px");
  });

  test("nothing but hex colours reaches the stylesheet", () => {
    const hostile = { ...AMBER, dark: { ...AMBER.dark, bg: "red}body{display:none" } };
    expect(ThemeTokensSchema.safeParse(hostile).success).toBe(false);
    expect(themeCss(AMBER)).toContain('html:root[data-theme="light"]{--bg:#f7f6f2');
  });

  test("a theme replaces all seven series colours or none", () => {
    expect(() => patchTheme(AMBER, { dark: { series: ["#112233"] } })).toThrow();
    const series = AMBER.light.series?.toReversed();
    expect(themeCss(patchTheme(AMBER, { dark: { series } }))).toContain(
      `--series-1:${series?.[0]}`,
    );
  });
});
