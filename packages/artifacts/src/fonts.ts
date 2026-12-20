import { AppError } from "@mosaic/core";
import { z } from "zod";
import { FontErrors } from "./errors.ts";
import type { ArtifactStorage } from "./storage.ts";

// fonts are fetched from these two addresses and nowhere else
const METADATA = "https://fonts.google.com/metadata/fonts";
const STYLES = "https://fonts.googleapis.com/css2";
const FILES = "https://fonts.gstatic.com/";

// the style sheet of Google answers with woff2 only to a browser that reads it
const AGENT =
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36";
const SUBSETS = new Set(["cyrillic", "cyrillic-ext", "latin", "latin-ext"]);
const WEIGHTS = [":wght@400;500;600;700", ":wght@400;700", ""];
const MAX_FILES = 40;
const MAX_FILE_BYTES = 1_000_000;
const TIMEOUT_MS = 15_000;
const CATALOG_TTL_MS = 24 * 60 * 60_000;

const Face = z.object({
  weight: z.string().regex(/^\d{3}( \d{3})?$/),
  style: z.enum(["normal", "italic"]),
  range: z.string().regex(/^[U+0-9A-Fa-f?, -]+$/),
  file: z.string().regex(/^\d{1,2}\.woff2$/),
});
type Face = z.output<typeof Face>;

const Catalog = z.object({
  familyMetadataList: z.array(
    z.object({ family: z.string(), category: z.string(), subsets: z.array(z.string()) }),
  ),
});

export interface FontInfo {
  family: string;
  category: string;
}

export type FontFetch = (url: string, init: RequestInit) => Promise<Response>;

const fontSlug = (family: string): string => family.toLowerCase().replaceAll(" ", "-");

/** served by the hub so the owner's browser never asks Google */
export class FontLibrary {
  private catalog: { at: number; fonts: FontInfo[] } | undefined;

  constructor(
    private readonly storage: ArtifactStorage,
    private readonly fetcher: FontFetch = fetch,
  ) {}

  private async get(url: string): Promise<Response> {
    try {
      return await this.fetcher(url, {
        headers: { "user-agent": AGENT },
        signal: AbortSignal.timeout(TIMEOUT_MS),
        redirect: "error",
      });
    } catch (error: unknown) {
      throw new AppError(FontErrors.FONT_SOURCE_UNAVAILABLE, { cause: error });
    }
  }

  /** Families that have Cyrillic, by a part of the name */
  async search(query: string, limit = 30): Promise<FontInfo[]> {
    if (!this.catalog || Date.now() - this.catalog.at > CATALOG_TTL_MS) {
      const response = await this.get(METADATA);
      const text = await response.text();
      const parsed = response.ok
        ? Catalog.safeParse(JSON.parse(text.slice(text.indexOf("{"))))
        : undefined;
      if (!parsed?.success) throw new AppError(FontErrors.FONT_SOURCE_UNAVAILABLE);
      this.catalog = {
        at: Date.now(),
        fonts: parsed.data.familyMetadataList
          .filter((item) => item.subsets.includes("cyrillic"))
          .map(({ family, category }) => ({ family, category })),
      };
    }
    const wanted = query.trim().toLowerCase();
    return this.catalog.fonts
      .filter((font) => font.family.toLowerCase().includes(wanted))
      .slice(0, limit);
  }

  private async faces(family: string): Promise<Face[] | undefined> {
    const bytes = await this.storage.get(`fonts/${fontSlug(family)}/faces.json`);
    if (!bytes) return undefined;
    const parsed = z.array(Face).safeParse(JSON.parse(new TextDecoder().decode(bytes)));
    return parsed.success ? parsed.data : undefined;
  }

  private async sheet(family: string): Promise<string> {
    for (const weights of WEIGHTS) {
      const name = encodeURIComponent(family).replaceAll("%20", "+");
      const response = await this.get(`${STYLES}?family=${name}${weights}&display=swap`);
      if (response.ok) return response.text();
      if (response.status >= 500) throw new AppError(FontErrors.FONT_SOURCE_UNAVAILABLE);
    }
    throw new AppError(FontErrors.FONT_NOT_SUITABLE);
  }

  /** a family without Cyrillic is refused */
  async ensure(family: string): Promise<void> {
    if (await this.faces(family)) return;
    const blocks = [
      ...(await this.sheet(family)).matchAll(/\/\* ([\w-]+) \*\/\s*@font-face \{([^}]*)\}/g),
    ]
      .map(([, subset = "", body = ""]) => ({
        subset,
        weight: /font-weight:\s*([\d ]+);/.exec(body)?.[1],
        style: /font-style:\s*(\w+);/.exec(body)?.[1],
        range: /unicode-range:\s*([^;]+);/.exec(body)?.[1],
        url: /src:\s*url\(([^)]+)\)/.exec(body)?.[1],
      }))
      .filter((block) => SUBSETS.has(block.subset) && block.url?.startsWith(FILES));
    if (!blocks.some((block) => block.subset === "cyrillic"))
      throw new AppError(FontErrors.FONT_NOT_SUITABLE);
    const slug = fontSlug(family);
    const files = new Map<string, string>();
    const faces: Face[] = [];
    for (const block of blocks) {
      const url = block.url ?? "";
      let file = files.get(url);
      if (file === undefined) {
        if (files.size >= MAX_FILES) continue;
        const response = await this.get(url);
        const bytes = new Uint8Array(await response.arrayBuffer());
        if (!response.ok || bytes.byteLength > MAX_FILE_BYTES)
          throw new AppError(FontErrors.FONT_SOURCE_UNAVAILABLE);
        file = `${files.size}.woff2`;
        files.set(url, file);
        await this.storage.put(`fonts/${slug}/${file}`, bytes, "font/woff2");
      }
      const face = Face.safeParse({ ...block, file });
      if (face.success) faces.push(face.data);
    }
    // written last: a family is there only when all of its files are
    await this.storage.put(
      `fonts/${slug}/faces.json`,
      new TextEncoder().encode(JSON.stringify(faces)),
      "application/json",
    );
  }

  /** The `@font-face` rules of a family the hub already has, empty otherwise */
  async css(family: string): Promise<string> {
    const slug = fontSlug(family);
    return ((await this.faces(family)) ?? [])
      .map(
        (face) =>
          `@font-face{font-family:'${family}';font-style:${face.style};font-weight:${face.weight};font-display:swap;src:url('/api/themes/fonts/${slug}/${face.file}') format('woff2');unicode-range:${face.range}}`,
      )
      .join("\n");
  }

  file(slug: string, name: string): Promise<Uint8Array | null> {
    return this.storage.get(`fonts/${slug}/${name}`);
  }
}
