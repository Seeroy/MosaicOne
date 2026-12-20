import type { Locale } from "@mosaic/i18n";
import { renderRich, type UiNode } from "@mosaic/renderer";
import { type Composer, type Context, GrammyError, InlineKeyboard } from "grammy";
import { type BotLinks, type ResolvedLinks, resolveLinks, screenButton } from "./links.ts";
import { markdownToHtml, MESSAGE_LIMIT } from "./markdown.ts";
import type { Agenda, AgendaPeriod, AgendaRequest, CalendarPort } from "./ports/calendar.ts";
import { botTexts, format } from "./texts.ts";

export interface CalendarCommandOptions extends BotLinks {
  locale?: Locale | undefined;
}

/** Short codes for callback_data: `cal:<period>:<date or - for today>` */
const CODES = {
  day: "d",
  threeDays: "t",
  week: "w",
  month: "m",
  year: "y",
} as const satisfies Record<AgendaPeriod, string>;
const PERIODS: Record<string, AgendaPeriod> = {
  d: "day",
  t: "threeDays",
  w: "week",
  m: "month",
  y: "year",
};

const CALENDAR_CALLBACK = /^cal:([dtwmy]):(\d{4}-\d{2}-\d{2}|-)$/;
const TITLE_MAX = 80;
const LOCATION_MAX = 40;

// a title is somebody else's text: it must not turn into a link or formatting of the bot's own message
const flat = (value: string, max: number): string => {
  const line = value
    .replace(/\s+/g, " ")
    .replace(/[*_`|]/g, " ")
    .replaceAll("](", "] (")
    .trim();
  return line.length <= max ? line : `${line.slice(0, max - 3).trimEnd()}...`;
};

const dateFormat = (
  locale: Locale,
  options: Intl.DateTimeFormatOptions,
): ((date: string) => string) => {
  const formatter = new Intl.DateTimeFormat(locale, { ...options, timeZone: "UTC" });
  return (date) => formatter.format(new Date(`${date}T00:00:00Z`));
};

const capitalized = (value: string): string => value.charAt(0).toUpperCase() + value.slice(1);

function titleOf(agenda: Agenda, locale: Locale): string {
  switch (agenda.period) {
    case "day":
      return capitalized(
        dateFormat(locale, { weekday: "long", day: "numeric", month: "long" })(agenda.from),
      );
    case "threeDays":
    case "week": {
      const short = dateFormat(locale, { day: "numeric", month: "long" });
      return `${short(agenda.from)} - ${short(agenda.to)}`;
    }
    case "month":
      return capitalized(dateFormat(locale, { month: "long", year: "numeric" })(agenda.from));
    case "year":
      return agenda.from.slice(0, 4);
    default:
      return agenda.period satisfies never;
  }
}

/** The message of a period: a list by days, or counts by months for a year, cut to what one message holds */
export function agendaMessage(agenda: Agenda, locale: Locale): string {
  const texts = botTexts(locale).calendar;
  const heading = dateFormat(locale, { weekday: "short", day: "numeric", month: "long" });
  const sections: UiNode[] = [];

  if (agenda.period === "year") {
    const month = dateFormat(locale, { month: "long" });
    const counts = new Map<string, number>();
    for (const day of agenda.days) {
      const key = `${day.date.slice(0, 7)}-01`;
      counts.set(key, (counts.get(key) ?? 0) + day.entries.length);
    }
    if (counts.size > 0)
      sections.push({
        type: "list",
        items: [...counts].map(([key, count]) => ({
          type: "row" as const,
          title: capitalized(month(key)),
          meta: format(texts.count, { count: String(count) }),
        })),
      });
  } else {
    let room = MESSAGE_LIMIT - 400;
    let left = 0;
    for (const day of agenda.days) {
      const rows = day.entries.flatMap((entry) => {
        const time =
          entry.start === null ? texts.allDay : `${entry.start}-${entry.end ?? entry.start}`;
        const where = entry.location ? ` · ${flat(entry.location, LOCATION_MAX)}` : "";
        const title = `${entry.done ? "✓ " : ""}${time} ${flat(entry.title, TITLE_MAX)}${where}`;
        room -= title.length + 4;
        if (room >= 0) return [{ type: "row" as const, title }];
        left += 1;
        return [];
      });
      if (rows.length === 0) continue;
      const list: UiNode = { type: "list", items: rows };
      sections.push(
        agenda.period === "day"
          ? list
          : { type: "section", title: capitalized(heading(day.date)), children: [list] },
      );
    }
    if (left > 0)
      sections.push({ type: "text", text: format(texts.more, { count: String(left) }) });
  }

  if (sections.length === 0) sections.push({ type: "text", text: texts.empty });
  if (agenda.failed.length > 0)
    sections.push({
      type: "text",
      text: format(texts.failed, { layers: flat(agenda.failed.join(", "), 200) }),
    });
  return renderRich({ type: "card", title: titleOf(agenda, locale), children: sections }).markdown;
}

const at = (period: AgendaPeriod, date: string | null): string =>
  `cal:${CODES[period]}:${date ?? "-"}`;

function agendaKeyboard(
  agenda: Agenda,
  options: CalendarCommandOptions,
  links: ResolvedLinks,
): InlineKeyboard {
  const texts = botTexts(options.locale).calendar;
  const keyboard = new InlineKeyboard()
    .text("‹", at(agenda.period, agenda.previous))
    .text(texts.today, at(agenda.period, null))
    .text("›", at(agenda.period, agenda.next))
    .row()
    .text(texts.day, at("day", agenda.from))
    .text(texts.week, at("week", agenda.from))
    .text(texts.month, at("month", agenda.from));
  const query = new URLSearchParams({ view: agenda.period, date: agenda.from }).toString();
  if (links.miniApp !== null)
    keyboard.row().webApp(texts.open, `${links.miniApp}/calendar?${query}`);
  else screenButton(keyboard.row(), texts.open, `/calendar?${query}`, links);
  return keyboard;
}

/** `/cal [phrase]`: the schedule as a message with buttons that walk through periods */
export function registerCalendar(
  bot: Composer<Context>,
  port: CalendarPort,
  options: CalendarCommandOptions,
): void {
  const locale = options.locale ?? "ru";
  const texts = botTexts(locale).calendar;
  const messageOf = async (agenda: Agenda) => ({
    text: markdownToHtml(agendaMessage(agenda, locale)),
    extra: {
      parse_mode: "HTML" as const,
      reply_markup: agendaKeyboard(agenda, options, await resolveLinks(options)),
    },
  });

  bot.command("cal", async (ctx) => {
    // a schedule is private, so it is never posted into a group
    if (ctx.chat.type !== "private" || !ctx.from) return;
    const phrase = ctx.match.trim();
    const request: AgendaRequest =
      phrase === ""
        ? { kind: "period", period: "day", date: null }
        : { kind: "phrase", text: phrase };
    const agenda = await port.agenda(BigInt(ctx.from.id), request);
    if (agenda === null) return;
    if (agenda === "unknownPhrase") {
      await ctx.reply(texts.unknown);
      return;
    }
    const { text, extra } = await messageOf(agenda);
    await ctx.reply(text, extra);
  });

  bot.callbackQuery(CALENDAR_CALLBACK, async (ctx) => {
    const [, code, date] = ctx.match;
    const period = code === undefined ? undefined : PERIODS[code];
    if (!period || date === undefined) return;
    // the owner is the verified sender; the buttons only name a period
    const agenda = await port.agenda(BigInt(ctx.from.id), {
      kind: "period",
      period,
      date: date === "-" ? null : date,
    });
    await ctx.answerCallbackQuery();
    if (agenda === null || agenda === "unknownPhrase") return;
    const { text, extra } = await messageOf(agenda);
    try {
      await ctx.editMessageText(text, extra);
    } catch (error: unknown) {
      // "today" pressed on today changes nothing, which Telegram reports as an error
      if (!(error instanceof GrammyError) || !error.description.includes("message is not modified"))
        throw error;
    }
  });
}
