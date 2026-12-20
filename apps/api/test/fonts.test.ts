import { describe, expect, test } from "bun:test";
import { FontLibrary, MemoryArtifactStorage } from "@mosaic/artifacts";

const block = (subset: string, url: string): string =>
  `/* ${subset} */\n@font-face {\n  font-family: 'Acme Sans';\n  font-style: normal;\n  font-weight: 400;\n  src: url(${url}) format('woff2');\n  unicode-range: U+0400-045F;\n}\n`;

const library = (sheet: string): { fonts: FontLibrary; asked: string[] } => {
  const asked: string[] = [];
  const fonts = new FontLibrary(new MemoryArtifactStorage(), async (url) => {
    asked.push(url);
    return new Response(url.includes("css2") ? sheet : "woff2");
  });
  return { fonts, asked };
};

describe("fonts of the hub", () => {
  test("a family is downloaded once and served from the hub's own address", async () => {
    const { fonts, asked } = library(
      block("cyrillic", "https://fonts.gstatic.com/a.woff2") +
        block("latin", "https://evil.test/b.woff2"),
    );
    await fonts.ensure("Acme Sans");
    await fonts.ensure("Acme Sans");
    expect(asked).toEqual([
      "https://fonts.googleapis.com/css2?family=Acme+Sans:wght@400;500;600;700&display=swap",
      "https://fonts.gstatic.com/a.woff2",
    ]);
    const css = await fonts.css("Acme Sans");
    expect(css).toContain("url('/api/themes/fonts/acme-sans/0.woff2')");
    expect(css).not.toContain("gstatic");
  });

  test("a family without Cyrillic is refused", async () => {
    const { fonts } = library(block("latin", "https://fonts.gstatic.com/a.woff2"));
    expect(fonts.ensure("Acme Sans")).rejects.toMatchObject({ code: "FONT_NOT_SUITABLE" });
    expect(await fonts.css("Acme Sans")).toBe("");
  });
});
