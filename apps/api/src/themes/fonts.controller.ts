import { AppError, CommonErrors, Endpoint } from "@mosaic/core";
import { Controller, Get, Header, Param, Query, StreamableFile } from "@nestjs/common";
import { z } from "zod";
import { TokenSection } from "../auth/token-scope.ts";
import { FontErrors, FontLibrary } from "@mosaic/artifacts";

const Search = z.object({ query: z.string().trim().max(60).default("") });

const FontList = z
  .object({ fonts: z.array(z.object({ family: z.string(), category: z.string() })) })
  .meta({ id: "FontList" });

@Controller("themes/fonts")
export class FontsController {
  constructor(private readonly fonts: FontLibrary) {}

  @TokenSection("settings")
  @Get()
  @Endpoint({
    operationId: "searchFonts",
    summary: "Families of Google Fonts that have Cyrillic, by a part of the name",
    response: FontList,
    errors: [FontErrors.FONT_SOURCE_UNAVAILABLE],
  })
  async search(
    @Query({ schema: Search }) query: z.output<typeof Search>,
  ): Promise<z.output<typeof FontList>> {
    return { fonts: await this.fonts.search(query.query) };
  }

  @TokenSection("settings")
  @Get(":slug/:file")
  @Header("Cache-Control", "private, max-age=31536000, immutable")
  @Endpoint({
    operationId: "getFontFile",
    summary: "One file of a font the hub has downloaded",
    binary: { contentType: "font/woff2" },
    errors: [CommonErrors.NOT_FOUND],
  })
  async file(
    @Param("slug", { schema: z.string().regex(/^[a-z0-9-]{1,60}$/) }) slug: string,
    @Param("file", { schema: z.string().regex(/^\d{1,2}\.woff2$/) }) file: string,
  ): Promise<StreamableFile> {
    const bytes = await this.fonts.file(slug, file);
    if (!bytes) throw new AppError(CommonErrors.NOT_FOUND);
    return new StreamableFile(bytes, { type: "font/woff2" });
  }
}
