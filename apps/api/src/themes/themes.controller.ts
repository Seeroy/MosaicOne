import {
  AMBER,
  AppError,
  Audit,
  CommonErrors,
  contrastWarnings,
  type Database,
  Endpoint,
  InjectPrisma,
  RequestContext,
  themeCss,
  type ThemeTokens,
  ThemeTokensSchema,
  ThemeWarningSchema,
} from "@mosaic/core";
import { FontErrors, FontLibrary } from "@mosaic/artifacts";
import { ModuleManager } from "@mosaic/module-runtime";
import { Body, Controller, Delete, Get, Param, Post, Put } from "@nestjs/common";
import { z } from "zod";
import { TokenSection } from "../auth/token-scope.ts";

const MAX_THEMES = 50;

const Name = z.string().trim().min(1).max(60);

const ThemeInput = z.object({ name: Name, tokens: ThemeTokensSchema }).meta({ id: "ThemeInput" });

const ThemeView = z
  .object({
    id: z.uuid(),
    name: z.string(),
    tokens: ThemeTokensSchema,
    /** pairs of text and background that are hard to read */
    warnings: z.array(ThemeWarningSchema),
  })
  .meta({ id: "Theme" });

const PackagedTheme = z
  .object({
    /** the slug of the package that brings it */
    module: z.string(),
    id: z.string(),
    name: z.object({ ru: z.string(), en: z.string() }),
    tokens: ThemeTokensSchema,
  })
  .meta({ id: "PackagedTheme" });

const ThemeList = z
  .object({
    /** the built-in Amber, the start of every new theme; it cannot be changed or removed */
    builtIn: ThemeTokensSchema,
    themes: z.array(ThemeView),
    /** themes of the installed packages; the owner adds one to their own to wear it */
    packaged: z.array(PackagedTheme),
    /** null: the built-in Amber */
    activeId: z.uuid().nullable(),
  })
  .meta({ id: "ThemeList" });

const ActiveInput = z.object({ id: z.uuid().nullable() }).meta({ id: "ActiveThemeInput" });

const ActiveStyle = z
  .object({ id: z.uuid().nullable(), css: z.string() })
  .meta({ id: "ActiveThemeStyle" });

const Params = z.object({ id: z.uuid() });

type View = z.output<typeof ThemeView>;

function view(row: { id: string; name: string; tokens: unknown }): View | undefined {
  const tokens = ThemeTokensSchema.safeParse(row.tokens);
  return tokens.success
    ? { id: row.id, name: row.name, tokens: tokens.data, warnings: contrastWarnings(tokens.data) }
    : undefined;
}

@Controller("themes")
export class ThemesController {
  constructor(
    @InjectPrisma() private readonly prisma: Database,
    private readonly fonts: FontLibrary,
    private readonly modules: ModuleManager,
  ) {}

  /** A theme of a package with tokens the hub cannot read is left out rather than break the gallery */
  private packaged(): z.output<typeof PackagedTheme>[] {
    return this.modules.contributions().flatMap((module) =>
      module.themes.flatMap((theme) => {
        const tokens = ThemeTokensSchema.safeParse(theme.tokens);
        return tokens.success
          ? [{ module: module.slug, id: theme.id, name: theme.name, tokens: tokens.data }]
          : [];
      }),
    );
  }

  private async download(tokens: ThemeTokens): Promise<void> {
    for (const family of [tokens.fonts?.sans, tokens.fonts?.mono])
      if (family !== undefined) await this.fonts.ensure(family);
  }

  private async style(tokens: ThemeTokens): Promise<string> {
    const faces = await Promise.all(
      [tokens.fonts?.sans, tokens.fonts?.mono]
        .filter((family) => family !== undefined)
        .map((family) => this.fonts.css(family)),
    );
    return [...faces.filter((css) => css !== ""), themeCss(tokens)].join("\n");
  }

  private async activeId(): Promise<string | null> {
    return (await this.prisma.themeSetting.findFirst())?.themeId ?? null;
  }

  private async found(id: string): Promise<View> {
    const row = await this.prisma.theme.findFirst({ where: { id } });
    const theme = row && view(row);
    if (!theme) throw new AppError(CommonErrors.NOT_FOUND);
    return theme;
  }

  @TokenSection("settings")
  @Get()
  @Endpoint({
    operationId: "listThemes",
    summary: "The owner's themes, the built-in one and which of them is on",
    response: ThemeList,
  })
  async list(): Promise<z.output<typeof ThemeList>> {
    const rows = await this.prisma.theme.findMany({ orderBy: { createdAt: "asc" } });
    return {
      builtIn: AMBER,
      themes: rows.flatMap((row) => view(row) ?? []),
      packaged: this.packaged(),
      activeId: await this.activeId(),
    };
  }

  @TokenSection("settings")
  @Get("active")
  @Endpoint({
    operationId: "getActiveThemeStyle",
    summary: "The stylesheet of the theme that is on, empty for the built-in one",
    response: ActiveStyle,
  })
  async active(): Promise<z.output<typeof ActiveStyle>> {
    const id = await this.activeId();
    if (id === null) return { id, css: "" };
    return { id, css: await this.style((await this.found(id)).tokens) };
  }

  @Audit({ action: "theme.activate", category: "settings", resourceType: "theme" })
  @TokenSection("settings")
  @Put("active")
  @Endpoint({
    operationId: "activateTheme",
    summary: "Put a theme on, or go back to the built-in one with null",
    response: ActiveStyle,
    errors: [CommonErrors.NOT_FOUND, FontErrors.FONT_SOURCE_UNAVAILABLE],
  })
  async activate(
    @Body({ schema: ActiveInput }) body: z.output<typeof ActiveInput>,
  ): Promise<z.output<typeof ActiveStyle>> {
    const theme = body.id === null ? undefined : await this.found(body.id);
    if (theme) await this.download(theme.tokens);
    const userId = RequestContext.userId();
    await this.prisma.themeSetting.upsert({
      where: { userId },
      create: { userId, themeId: body.id },
      update: { themeId: body.id },
    });
    RequestContext.auditNote({ resourceName: theme?.name ?? "Amber" });
    return { id: body.id, css: theme ? await this.style(theme.tokens) : "" };
  }

  @Audit({ action: "theme.create", category: "settings", resourceType: "theme" })
  @TokenSection("settings")
  @Post()
  @Endpoint({
    operationId: "createTheme",
    summary: "Add a theme: a copy of another one or an imported file",
    response: ThemeView,
    errors: [CommonErrors.BAD_REQUEST, FontErrors.FONT_NOT_SUITABLE],
  })
  async create(@Body({ schema: ThemeInput }) body: z.output<typeof ThemeInput>): Promise<View> {
    if ((await this.prisma.theme.count()) >= MAX_THEMES)
      throw new AppError(CommonErrors.BAD_REQUEST, { detail: `No more than ${MAX_THEMES} themes` });
    await this.download(body.tokens);
    const row = await this.prisma.theme.create({
      data: { userId: RequestContext.userId(), name: body.name, tokens: body.tokens },
    });
    RequestContext.auditNote({ resourceName: body.name });
    return {
      id: row.id,
      name: row.name,
      tokens: body.tokens,
      warnings: contrastWarnings(body.tokens),
    };
  }

  @Audit({ action: "theme.update", category: "settings", resourceType: "theme" })
  @TokenSection("settings")
  @Put(":id")
  @Endpoint({
    operationId: "updateTheme",
    summary: "Change the name or the tokens of a theme",
    response: ThemeView,
    errors: [CommonErrors.NOT_FOUND],
  })
  async update(
    @Param({ schema: Params }) params: z.output<typeof Params>,
    @Body({ schema: ThemeInput }) body: z.output<typeof ThemeInput>,
  ): Promise<View> {
    await this.found(params.id);
    await this.download(body.tokens);
    await this.prisma.theme.update({
      where: { id: params.id },
      data: { name: body.name, tokens: body.tokens },
    });
    RequestContext.auditNote({ resourceName: body.name });
    return { id: params.id, ...body, warnings: contrastWarnings(body.tokens) };
  }

  @Audit({ action: "theme.delete", category: "settings", resourceType: "theme" })
  @TokenSection("settings")
  @Delete(":id")
  @Endpoint({
    operationId: "deleteTheme",
    summary: "Remove a theme; if it was on, the built-in one comes back",
    response: ActiveInput,
    errors: [CommonErrors.NOT_FOUND],
  })
  async remove(
    @Param({ schema: Params }) params: z.output<typeof Params>,
  ): Promise<z.output<typeof ActiveInput>> {
    const theme = await this.found(params.id);
    await this.prisma.theme.delete({ where: { id: params.id } });
    RequestContext.auditNote({ resourceName: theme.name });
    return { id: await this.activeId() };
  }
}
