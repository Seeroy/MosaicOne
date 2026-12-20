import { toLocale } from "@mosaic/i18n";
import type { CalendarLayerRange } from "@mosaic/sdk";
import { z } from "zod";
import { CALENDAR_COLORS } from "./schemas.ts";
import { dayBounds } from "./reading.ts";
import type { Owner } from "./owner.ts";

const MAX_ITEMS_PER_LAYER = 500;
const LOAD_TIMEOUT_MS = 3_000;

// amber and orange are taken by the accent and the warning (GUIDELINES 2.4)
const LAYER_COLORS = ["sky", "violet", "rose", "teal", "emerald", "lime", "indigo"] as const;

/** ModuleManager satisfies it as is */
export interface LayerHost {
  contributions(): ReadonlyArray<{
    slug: string;
    name: { ru: string; en: string };
    tile: { color: string };
    calendarLayers: ReadonlyArray<{
      id: string;
      title: { ru: string; en: string };
      movable: boolean;
      resizable: boolean;
      completable: boolean;
      hatched: boolean;
    }>;
  }>;
  loadCalendarLayer(key: string, range: CalendarLayerRange): Promise<readonly unknown[]>;
  linkOf(ref: unknown): string | null;
}

export interface Layer {
  /** `<slug>.<id>`, the name the owner hides it by */
  key: string;
  module: string;
  moduleName: { ru: string; en: string };
  title: string;
  color: string;
  movable: boolean;
  resizable: boolean;
  completable: boolean;
  /** drawn hatched, like time that was spent */
  hatched: boolean;
}

const DateOrTime = z.string().regex(/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/);

// a module in this process hands over plain objects nobody has checked yet
const ItemSchema = z.object({
  id: z.string().min(1).max(200),
  title: z.string().max(300),
  start: DateOrTime,
  end: DateOrTime,
  allDay: z.boolean(),
  done: z.boolean().optional(),
  movable: z.boolean().optional(),
  ref: z.object({ type: z.string(), id: z.string() }).optional(),
  actions: z
    .array(
      z.object({
        label: z.string().min(1).max(40),
        tool: z.string().min(1).max(80),
        input: z.record(z.string(), z.json()).optional(),
      }),
    )
    .max(3)
    .optional(),
});

export type LayerItem = z.output<typeof ItemSchema> & { layer: string; link?: string };

const hashOf = (text: string): number =>
  [...text].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) >>> 0, 7);

/** a tile that names no calendar colour gets a stable one */
function layerColor(tile: string, slug: string): string {
  const named = CALENDAR_COLORS.find((color) => color === tile);
  if (named) return named;
  return LAYER_COLORS[hashOf(slug) % LAYER_COLORS.length] ?? "sky";
}

/** Titles come in the language of the owner; without one the keys are all the caller needs */
export function listLayers(modules: LayerHost, language = "ru"): Layer[] {
  return modules.contributions().flatMap((module) =>
    module.calendarLayers.map((layer) => ({
      key: `${module.slug}.${layer.id}`,
      module: module.slug,
      moduleName: module.name,
      title: layer.title[toLocale(language)],
      color: layerColor(module.tile.color, module.slug),
      movable: layer.movable,
      resizable: layer.resizable,
      completable: layer.completable,
      hatched: layer.hatched,
    })),
  );
}

/** a failed or slow module only loses its own layer, listed in `failed` */
export async function loadLayerItems(
  modules: LayerHost,
  owner: Owner,
  days: { from: string; to: string },
  keys: readonly string[],
): Promise<{ items: LayerItem[]; failed: string[] }> {
  const bounds = dayBounds(owner.timeZone, days.from, days.to);
  const range = {
    userId: owner.userId,
    from: bounds.from.toISOString(),
    to: bounds.to.toISOString(),
    timeZone: owner.timeZone,
    locale: owner.language,
  };
  const failed: string[] = [];
  const groups = await Promise.all(
    keys.map(async (key) => {
      try {
        const raw = await Promise.race([
          modules.loadCalendarLayer(key, range),
          Bun.sleep(LOAD_TIMEOUT_MS).then((): never => {
            throw new Error("the layer timed out");
          }),
        ]);
        return raw.slice(0, MAX_ITEMS_PER_LAYER).flatMap((candidate) => {
          const item = ItemSchema.safeParse(candidate);
          if (!item.success) return [];
          // a button of a layer runs only the tools of the module the layer belongs to
          const slug = key.slice(0, key.indexOf("."));
          const actions = item.data.actions?.filter((one) => one.tool.startsWith(`${slug}.`));
          const link = modules.linkOf(item.data.ref);
          return [
            {
              ...item.data,
              ...(actions && { actions }),
              layer: key,
              ...(link !== null && { link }),
            },
          ];
        });
      } catch {
        failed.push(key);
        return [];
      }
    }),
  );
  return {
    items: groups.flat().toSorted((a, b) => a.start.localeCompare(b.start)),
    failed: failed.toSorted(),
  };
}
