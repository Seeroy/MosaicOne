import { toLocale } from "@mosaic/i18n";
import type { ToolCallContext, ViewSource } from "@mosaic/agent";
import type { Database } from "@mosaic/core";
import { utcToLocal } from "@mosaic/scheduler";
import { z } from "zod";
import { type AgendaDay, type AgendaEntry, agendaRange } from "./agenda.ts";
import type { LayerHost } from "./layers.ts";
import { loadAgenda } from "./period.ts";
import { LocalDateSchema } from "./schemas.ts";
import { getSettings } from "./settings.ts";
import type { Owner } from "./owner.ts";

const IDS = ["calendar.today", "calendar.week"] as const;
type ViewId = (typeof IDS)[number];

const TITLES = {
  "calendar.today": { ru: "День в календаре", en: "Calendar day" },
  "calendar.week": { ru: "Неделя в календаре", en: "Calendar week" },
} as const satisfies Record<ViewId, { ru: string; en: string }>;

const Params = z.strictObject({
  date: LocalDateSchema.optional().describe("A day of the period; by default today"),
});

const MAX_ROWS = 40;
const MAX_ITEMS_IN_WIDGET = 7;

const WORDS = {
  ru: {
    today: "День",
    week: "Неделя",
    allDay: "весь день",
    done: "сделано",
    open: "Открыть календарь",
    empty: "Здесь пусто",
    more: "Ещё: {count}",
    failed: "Не ответили слои: {layers}",
  },
  en: {
    today: "Day",
    week: "Week",
    allDay: "all day",
    done: "done",
    open: "Open the calendar",
    empty: "Nothing here",
    more: "{count} more",
    failed: "Layers that did not answer: {layers}",
  },
} as const;

const dateFormat = (language: string, options: Intl.DateTimeFormatOptions) => {
  const formatter = new Intl.DateTimeFormat(language, { ...options, timeZone: "UTC" });
  return (date: string): string => formatter.format(new Date(`${date}T00:00:00Z`));
};

const timeOfEntry = (entry: AgendaEntry, allDay: string): string => {
  if (entry.start === null) return allDay;
  return entry.end === null || entry.end === entry.start
    ? entry.start
    : `${entry.start}-${entry.end}`;
};

/** without a day it is what is left of this week */
async function periodOf(prisma: Database, id: ViewId, asked: string | undefined, today: string) {
  const date = asked ?? today;
  if (id === "calendar.today") return agendaRange("day", date, 1);
  const { weekStart } = await getSettings(prisma);
  const week = agendaRange("week", date, weekStart);
  // the days gone by would push what is still ahead out of a short widget
  return asked === undefined ? { ...week, from: today } : week;
}

function rowsOf(days: readonly AgendaDay[], id: ViewId, language: "ru" | "en") {
  const words = WORDS[language];
  const day = dateFormat(language, { weekday: "short", day: "numeric", month: "short" });
  return days.flatMap(({ date, entries }) =>
    entries.map((entry) => {
      const meta = [
        id === "calendar.week" ? day(date) : "",
        timeOfEntry(entry, words.allDay),
        entry.location,
        entry.done ? words.done : "",
      ]
        .filter((part) => part !== "")
        .join(" · ");
      return {
        type: "row" as const,
        title: entry.title.slice(0, 200),
        meta,
        ...(entry.done && { tone: "mut" as const }),
        ...(entry.actions && {
          actions: entry.actions.slice(0, 2).map((action) => ({
            type: "button" as const,
            label: action.label,
            action: { tool: action.tool, ...(action.input && { input: action.input }) },
          })),
        }),
      };
    }),
  );
}

async function render(
  prisma: Database,
  modules: LayerHost,
  id: ViewId,
  params: unknown,
  context: ToolCallContext,
) {
  const { date } = Params.parse(params ?? {});
  const language = toLocale(context.locale);
  const words = WORDS[language];
  const owner: Owner = {
    userId: context.userId,
    language: context.locale,
    timeZone: context.timeZone,
  };
  const today = utcToLocal(new Date(), owner.timeZone).slice(0, 10);
  const range = await periodOf(prisma, id, date, today);
  const agenda = await loadAgenda(prisma, modules, owner, range);
  const rows = rowsOf(agenda.days, id, language);
  const long = dateFormat(language, { weekday: "long", day: "numeric", month: "long" });
  const short = dateFormat(language, { day: "numeric", month: "long" });
  const title =
    id === "calendar.today"
      ? `${words.today}: ${long(range.from)}`
      : `${words.week}: ${short(range.from)} - ${short(range.to)}`;
  const view = id === "calendar.today" ? "day" : "week";
  return {
    widget: { kind: "list", maxItems: MAX_ITEMS_IN_WIDGET },
    node: {
      type: "card",
      title,
      children: [
        rows.length === 0
          ? { type: "empty", title: words.empty, icon: "calendar" }
          : { type: "list", items: rows.slice(0, MAX_ROWS) },
        ...(rows.length > MAX_ROWS
          ? [{ type: "text", text: words.more.replace("{count}", String(rows.length - MAX_ROWS)) }]
          : []),
        ...(agenda.failed.length > 0
          ? [{ type: "text", text: words.failed.replace("{layers}", agenda.failed.join(", ")) }]
          : []),
        {
          type: "button",
          label: words.open,
          action: { navigate: `/calendar?view=${view}&date=${range.from}` },
        },
      ],
    },
  };
}

const isCore = (viewId: string): viewId is ViewId => IDS.some((id) => id === viewId);

/** views of the core; their buttons call the tools of the module an item came from (spec 3.5) */
export function withCalendarViews(prisma: Database, modules: ViewSource & LayerHost): ViewSource {
  const paramsSchema = z.toJSONSchema(Params, { io: "input" });
  return {
    isCore,
    contributions: () => [
      { views: IDS.map((id) => ({ id, paramsSchema, title: TITLES[id] })) },
      ...modules.contributions(),
    ],
    renderView: (viewId, params, context) =>
      isCore(viewId)
        ? render(prisma, modules, viewId, params, context)
        : modules.renderView(viewId, params, context),
  };
}
