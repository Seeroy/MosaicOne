import type { FontLibrary } from "@mosaic/artifacts";
import {
  AMBER,
  AppError,
  contrastWarnings,
  type Database,
  patchTheme,
  readableTheme,
  ThemePatchSchema,
  type ThemeTokens,
  ThemeTokensSchema,
} from "@mosaic/core";
import { z } from "zod";
import { type CoreTool, defineCoreTool, grouped } from "./core-tools.ts";

const MAX_THEMES = 50;

const Name = z.string().trim().min(1).max(60);

const Activated = z.object({ previousId: z.string().nullable() });
const Created = Activated.extend({ theme: z.object({ id: z.string() }) });
const Updated = z.object({
  previous: z.object({ id: z.string(), name: z.string(), tokens: ThemeTokensSchema }),
});

type Fonts = Pick<FontLibrary, "search" | "ensure">;

/** The looks of the hub in words (ADR-0041): every change runs at once and "Undo" takes it back */
export function createThemeTools(prisma: Database, fonts: Fonts): CoreTool[] {
  const activeId = async (): Promise<string | null> =>
    (await prisma.themeSetting.findFirst())?.themeId ?? null;

  const wear = async (userId: string, themeId: string | null): Promise<string | null> => {
    const previousId = await activeId();
    await prisma.themeSetting.upsert({
      where: { userId },
      create: { userId, themeId },
      update: { themeId },
    });
    return previousId;
  };

  const find = async (
    id: string,
  ): Promise<{ id: string; name: string; tokens: ThemeTokens } | undefined> => {
    const row = await prisma.theme.findFirst({ where: { id } });
    const tokens = ThemeTokensSchema.safeParse(row?.tokens);
    return row && tokens.success ? { id: row.id, name: row.name, tokens: tokens.data } : undefined;
  };

  const missing = { error: "No such theme, list them with themes_list" };

  /** The hub downloads every new family before a theme names it; null when all of them are there */
  const fetchFonts = async (
    patch: z.output<typeof ThemePatchSchema>,
  ): Promise<{ error: string } | null> => {
    for (const family of [patch.fonts?.sans, patch.fonts?.mono]) {
      if (typeof family !== "string") continue;
      try {
        await fonts.ensure(family);
      } catch (error: unknown) {
        if (!(error instanceof AppError)) throw error;
        return error.code === "FONT_NOT_SUITABLE"
          ? {
              error: `${family} has no Cyrillic or is not on Google Fonts, pick one with themes_fonts`,
            }
          : { error: "Google Fonts did not answer, keep the current fonts and say so" };
      }
    }
    return null;
  };

  const findFonts = defineCoreTool({
    name: "themes_fonts",
    label: { ru: "Подбираю шрифты", en: "Look up fonts" },
    description:
      "Google Fonts families that have Cyrillic, by a part of the name (empty for the first ones): what themes_create and themes_update take in tokens.fonts.",
    kind: "read",
    input: z.object({ query: z.string().max(60).default("") }),
    run: async ({ query }) => {
      try {
        return { fonts: await fonts.search(query, 20) };
      } catch (error: unknown) {
        if (error instanceof AppError) return { error: "Google Fonts did not answer" };
        throw error;
      }
    },
  });

  const list = defineCoreTool({
    name: "themes_list",
    label: { ru: "Список тем", en: "List themes" },
    description:
      "The themes of the hub: their ids and names, which one is on, and the tokens of that one (colours of the dark and the light look, corner radii, shadows, background glow, fonts).",
    kind: "read",
    input: z.object({}),
    run: async () => {
      const rows = await prisma.theme.findMany({ orderBy: { createdAt: "asc" } });
      const on = await activeId();
      return {
        activeId: on,
        builtIn: { id: null, name: "Amber" },
        themes: rows.map((row) => ({ id: row.id, name: row.name })),
        active: (on === null ? undefined : (await find(on))?.tokens) ?? AMBER,
      };
    },
  });

  const create = defineCoreTool({
    name: "themes_create",
    label: { ru: "Новая тема", en: "New theme" },
    description:
      "Make a new theme from the owner's description and put it on. It starts from `baseId` (the built-in Amber when omitted) with `tokens` laid over it; give colours as #rrggbb for both the dark and the light look: bg, surface, surfaceWarm, fg, muted, accent, accentOn (text on the accent), accentText, shadow (the colour of shadows, #rrggbbaa for a softer one), series (seven colours telling categories apart, change them only when asked). tokens.shadows sets how far the shadows of cards (card) and of floating layers (raised) reach, from 0 (flat) through 1 (as in Amber) to 2. Fonts go in tokens.fonts as Google Fonts families (sans for the interface, mono for code), found with themes_fonts. Texts that would be hard to read are corrected for you.",
    kind: "write",
    reversible: true,
    input: z.object({
      name: Name,
      baseId: z.uuid().optional(),
      tokens: ThemePatchSchema,
      apply: z.boolean().default(true),
    }),
    run: async ({ name, baseId, tokens, apply }, context) => {
      const base = baseId === undefined ? AMBER : (await find(baseId))?.tokens;
      if (!base) return missing;
      const fontProblem = await fetchFonts(tokens);
      if (fontProblem) return fontProblem;
      if ((await prisma.theme.count()) >= MAX_THEMES)
        return { error: `There are ${MAX_THEMES} themes already, change one instead` };
      const asked = patchTheme(base, tokens);
      const made = readableTheme(asked);
      const row = await prisma.theme.create({
        data: { userId: context.userId, name, tokens: made },
      });
      const previousId = apply ? await wear(context.userId, row.id) : await activeId();
      return {
        theme: { id: row.id, name },
        applied: apply,
        previousId,
        correctedForContrast: contrastWarnings(asked).length,
      };
    },
    undo: async (_input, context, output) => {
      const parsed = Created.safeParse(output);
      if (!parsed.success) return { undone: false };
      if ((await activeId()) === parsed.data.theme.id)
        await wear(context.userId, parsed.data.previousId);
      await prisma.theme.deleteMany({ where: { id: parsed.data.theme.id } });
      return { undone: true };
    },
  });

  const update = defineCoreTool({
    name: "themes_update",
    label: { ru: "Изменить тему", en: "Change a theme" },
    about: async ({ id, name }) => name ?? (await find(id))?.name ?? null,
    description:
      "Change a theme of the owner: pass only the tokens that change; a font set to null goes back to the built-in one. The built-in Amber cannot be changed, make a copy with themes_create.",
    kind: "write",
    reversible: true,
    input: z.object({ id: z.uuid(), name: Name.optional(), tokens: ThemePatchSchema }),
    run: async ({ id, name, tokens }) => {
      const previous = await find(id);
      if (!previous) return missing;
      const fontProblem = await fetchFonts(tokens);
      if (fontProblem) return fontProblem;
      const asked = patchTheme(previous.tokens, tokens);
      await prisma.theme.update({
        where: { id },
        data: { name: name ?? previous.name, tokens: readableTheme(asked) },
      });
      return {
        theme: { id, name: name ?? previous.name },
        previous,
        correctedForContrast: contrastWarnings(asked).length,
      };
    },
    undo: async (_input, _context, output) => {
      const parsed = Updated.safeParse(output);
      if (!parsed.success) return { undone: false };
      const { id, name, tokens } = parsed.data.previous;
      await prisma.theme.updateMany({ where: { id }, data: { name, tokens } });
      return { undone: true };
    },
  });

  const apply = defineCoreTool({
    name: "themes_apply",
    label: { ru: "Включить тему", en: "Put a theme on" },
    about: async ({ id }, { locale }) =>
      id === null ? (locale === "en" ? "Amber" : "Янтарь") : ((await find(id))?.name ?? null),
    description: "Put a theme on, or go back to the built-in Amber with id null.",
    kind: "write",
    reversible: true,
    input: z.object({ id: z.uuid().nullable() }),
    run: async ({ id }, context) => {
      if (id !== null && !(await find(id))) return missing;
      return { activeId: id, previousId: await wear(context.userId, id) };
    },
    undo: async (_input, context, output) => {
      const parsed = Activated.safeParse(output);
      if (!parsed.success) return { undone: false };
      const { previousId } = parsed.data;
      await wear(
        context.userId,
        previousId !== null && (await find(previousId)) ? previousId : null,
      );
      return { undone: true };
    },
  });

  return grouped("themes", [list, findFonts, create, update, apply]);
}
