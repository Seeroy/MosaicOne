import type { AskDeclarations, EntityRef, Localized, Manifest, ModuleIcon } from "@mosaic/sdk";
import type {
  AutomationInfo,
  CalendarLayerInfo,
  EntityInfo,
  LinkableInfo,
  SearchProviderInfo,
  ViewInfo,
} from "./instance.ts";

/** the api, worker and screens read only this, so a screen cannot know more than the core */
export interface ModuleContribution {
  id: string;
  slug: string;
  name: Manifest["name"];
  version: string;
  tile: Manifest["tile"];
  /** where the module runs: in this process of the core, or in its own host */
  where: "in-process" | "host";
  screens: ScreenContribution[];
  slots: SlotContribution[];
  /** the screens that show one thing of the module, for references to it */
  entityLinks: Array<{ entity: string; path: string }>;
  tools: string[];
  entities: EntityInfo[];
  views: ViewInfo[];
  automations: AutomationInfo[];
  /** commands of the bot: `command` is what the owner types, `name` is the module's own */
  commands: Array<{ name: string; command: string; description: Localized }>;
  searchProviders: SearchProviderInfo[];
  knowledgeProviders: string[];
  linkables: LinkableInfo[];
  calendarLayers: Array<Omit<CalendarLayerInfo, "title"> & { title: Localized }>;
  /** the kinds of its things one account may let another see */
  shares: Manifest["shares"];
  /** names the module offers to `ctx.modules.call` */
  exports: string[];
  /** event types the module listens to */
  subscriptions: string[];
  /** themes of the package, their tokens not checked yet */
  themes: Manifest["themes"];
  /** what the hub may ask about on its behalf; `offered` are the intakes other modules may offer (ADR-0052) */
  asks: AskDeclarations & { offered: string[] };
}

/** What fills a place: a component of the bundle, or a view the core draws itself */
export type Filling = { component: string } | { view: string };
export type ScreenContribution = { path: string; nav?: SectionNav } & Filling;
/** A screen that names itself in the navigation, as a sub-section of its module */
export interface SectionNav {
  title: Localized;
  icon: ModuleIcon;
  order: number;
  counter?: string;
}
export type SlotContribution = { slot: string; order: number } & Filling;

type Declared = NonNullable<Manifest["frontend"]>["contributes"];

const fillingOf = (item: { component?: string | undefined; view?: string | undefined }): Filling =>
  item.view === undefined ? { component: item.component ?? "" } : { view: item.view };

const sectionOf = (nav: Declared["screens"][number]["nav"]): { nav?: SectionNav } => {
  if (nav?.title === undefined || nav.icon === undefined) return {};
  const { title, icon, order, counter } = nav;
  return { nav: { title, icon, order, ...(counter !== undefined && { counter }) } };
};

export const screensOf = (contributes: Declared | undefined): ScreenContribution[] =>
  (contributes?.screens ?? []).map((screen) => ({
    path: screen.path,
    ...fillingOf(screen),
    ...sectionOf(screen.nav),
  }));

export const slotsOf = (contributes: Declared | undefined): SlotContribution[] =>
  (contributes?.slots ?? []).map((entry) => ({
    slot: entry.slot,
    order: entry.order,
    ...fillingOf(entry),
  }));

/** A screen or a slot filled by a view the code never registered would be an empty place on the screen */
export function missingViews(manifest: Manifest, views: ReadonlyArray<{ id: string }>): string[] {
  const contributes = manifest.frontend?.contributes;
  const known = new Set(views.map((view) => view.id));
  return [...(contributes?.screens ?? []), ...(contributes?.slots ?? [])].flatMap((item) =>
    item.view !== undefined && !known.has(item.view) ? [item.view] : [],
  );
}

const localized = (title: string | Localized): Localized =>
  typeof title === "string" ? { ru: title, en: title } : title;

export function contributionOf(
  manifest: Manifest,
  parts: { calendarLayers: CalendarLayerInfo[] } & Pick<
    ModuleContribution,
    | "where"
    | "tools"
    | "entities"
    | "views"
    | "automations"
    | "searchProviders"
    | "knowledgeProviders"
    | "linkables"
    | "commands"
    | "exports"
    | "subscriptions"
  > & { asks: AskDeclarations },
): ModuleContribution {
  const contributes = manifest.frontend?.contributes;
  return {
    id: manifest.id,
    slug: manifest.slug,
    name: manifest.name,
    version: manifest.version,
    tile: manifest.tile,
    screens: screensOf(contributes),
    slots: slotsOf(contributes),
    entityLinks: contributes?.entityLinks ?? [],
    themes: manifest.themes,
    shares: manifest.shares,
    ...parts,
    asks: {
      ...parts.asks,
      offered: parts.asks.intakes
        .map((intake) => intake.id)
        .filter((id) => manifest.exports.includes(id)),
    },
    calendarLayers: parts.calendarLayers.map((layer) => ({
      ...layer,
      title: localized(layer.title),
    })),
  };
}

/** The path of the screen that shows a thing of one of these modules; null when none of them does */
export function entityPath(
  contributions: Iterable<Pick<ModuleContribution, "id" | "slug" | "entityLinks">>,
  ref: EntityRef,
): string | null {
  for (const contribution of contributions) {
    if (contribution.id !== ref.module) continue;
    const link = contribution.entityLinks.find((candidate) => candidate.entity === ref.entity);
    if (!link) return null;
    const path = link.path.replace(/:[A-Za-z0-9]+/, () => encodeURIComponent(ref.id));
    return `/m/${contribution.slug}${path}`;
  }
  return null;
}
