/** new core widgets also go to apps/web core-widgets.tsx, order here is the default layout order */
export const HOME_CORE_WIDGET_IDS = [
  "hero",
  "budget",
  "drafts",
  "ribbon",
  "metrics",
  "spending",
  "modules",
  "byModules",
  "today",
  "activity",
] as const;

export type HomeCoreWidgetId = (typeof HOME_CORE_WIDGET_IDS)[number];

/** What each widget of the core shows, as the agent reads it */
export const HOME_CORE_ABOUT = {
  hero: "the headline of the day",
  budget: "the AI budget",
  drafts: "drafts that wait for a decision, shown only while there are some",
  ribbon: "the ribbon of today's events",
  metrics: "numbers of the day",
  spending: "AI spending for 30 days",
  modules: "where the AI spending goes",
  byModules: "AI spending by module",
  today: "today's list",
  activity: "what the agent changed",
} as const satisfies Record<HomeCoreWidgetId, string>;

export const HOME_FORMS = ["wide", "phone"] as const;
export type HomeForm = (typeof HOME_FORMS)[number];

/** the columns of the grid of each form */
export const HOME_COLUMNS = { wide: 4, phone: 2 } as const satisfies Record<HomeForm, number>;

/** `w` in columns, `h` in row units; zero means as tall as the content */
interface HomeSize {
  w: number;
  h: number;
}

type Sizes = Record<HomeForm, HomeSize>;

const sizes = (wide: number, phone: number): Sizes => ({
  wide: { w: wide, h: 0 },
  phone: { w: phone, h: 0 },
});

export const HOME_CORE_SIZES = {
  hero: sizes(3, 2),
  budget: sizes(1, 2),
  drafts: sizes(4, 2),
  ribbon: sizes(4, 2),
  metrics: sizes(4, 2),
  spending: sizes(2, 2),
  modules: sizes(2, 2),
  byModules: sizes(2, 2),
  today: sizes(2, 2),
  activity: sizes(2, 2),
} as const satisfies Record<HomeCoreWidgetId, Sizes>;

/** what a widget of a module or of the owner takes when it is added */
export const HOME_ADDED_SIZES: Sizes = sizes(2, 2);

/** The installed modules as far as the main screen asks about them; ModuleManager satisfies it as is */
export interface HomeModules {
  contributions(): ReadonlyArray<{
    slug: string;
    slots: ReadonlyArray<{
      slot: string;
      order: number;
      view?: string | undefined;
      component?: string | undefined;
    }>;
  }>;
}

function slotted(modules: HomeModules, slots: readonly string[]): string[] {
  const found = modules
    .contributions()
    .flatMap((module) =>
      module.slots.flatMap((entry) => {
        const name = entry.view ?? entry.component;
        return slots.includes(entry.slot) && name !== undefined
          ? [{ id: `${module.slug}:${name}`, order: entry.order }]
          : [];
      }),
    )
    .toSorted((a, b) => a.order - b.order || a.id.localeCompare(b.id))
    .map((entry) => entry.id);
  return [...new Set(found)];
}

/** The widgets that modules put beside the hero (`home.side`): they are part of the default layout */
export const homeSideOf = (modules: HomeModules): string[] => slotted(modules, ["home.side"]);

/** Every widget the active modules offer to the main screen */
export const homeSlotWidgetsOf = (modules: HomeModules): string[] =>
  slotted(modules, ["home.side", "home.widgets"]);
