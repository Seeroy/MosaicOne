/** no imports and no model: web search, the palette and the bot share it */

export type PhraseView = "day" | "threeDays" | "week" | "month" | "year";

export interface Period {
  view: PhraseView;
  /** a day inside the period, `YYYY-MM-DD` */
  date: string;
}

const DAY_MS = 86_400_000;

const toMs = (date: string): number => Date.parse(`${date}T00:00:00Z`);
const fromMs = (ms: number): string => new Date(ms).toISOString().slice(0, 10);
const shiftDays = (date: string, days: number): string => fromMs(toMs(date) + days * DAY_MS);
const weekdayOf = (date: string): number => new Date(toMs(date)).getUTCDay();
const pad = (n: number): string => String(n).padStart(2, "0");

const daysIn = (year: number, month: number): number =>
  new Date(Date.UTC(year, month, 0)).getUTCDate();

function shiftMonths(date: string, months: number): string {
  const [year = 1970, month = 1, day = 1] = date.split("-").map(Number);
  const index = year * 12 + month - 1 + months;
  const y = Math.floor(index / 12);
  const m = (index % 12) + 1;
  return `${y}-${pad(m)}-${pad(Math.min(day, daysIn(y, m)))}`;
}

/** A real date of the calendar, or null for the 31st of February */
function dateOf(year: number, month: number, day: number): string | null {
  if (year < 1970 || year > 2199 || month < 1 || month > 12) return null;
  return day >= 1 && day <= daysIn(year, month) ? `${year}-${pad(month)}-${pad(day)}` : null;
}

const MONTHS: ReadonlyArray<RegExp> = [
  /^(январ[ьяе]|january|jan)$/,
  /^(феврал[ьяе]|february|feb)$/,
  /^(март[ае]?|march|mar)$/,
  /^(апрел[ьяе]|april|apr)$/,
  /^(ма[йяе]|may)$/,
  /^(июн[ьяе]|june|jun)$/,
  /^(июл[ьяе]|july|jul)$/,
  /^(август[ае]?|august|aug)$/,
  /^(сентябр[ьяе]|september|sept?)$/,
  /^(октябр[ьяе]|october|oct)$/,
  /^(ноябр[ьяе]|november|nov)$/,
  /^(декабр[ьяе]|december|dec)$/,
];

// 0 is Sunday, as everywhere else in the calendar
const WEEKDAYS: ReadonlyArray<RegExp> = [
  /^(воскресень[ея]|вс|sunday|sun)$/,
  /^(понедельник[ае]?|пн|monday|mon)$/,
  /^(вторник[ае]?|вт|tuesday|tue)$/,
  /^(сред[ауые]|ср|wednesday|wed)$/,
  /^(четверг[ае]?|чт|thursday|thu)$/,
  /^(пятниц[ауые]|пт|friday|fri)$/,
  /^(суббот[ауые]|сб|saturday|sat)$/,
];

const DAY_WORDS: ReadonlyArray<readonly [RegExp, number]> = [
  [/^(сегодня|today)$/, 0],
  [/^(завтра|tomorrow)$/, 1],
  [/^(послезавтра|day after tomorrow)$/, 2],
  [/^(вчера|yesterday)$/, -1],
  [/^(позавчера|day before yesterday)$/, -2],
];

type Unit = "day" | "week" | "month" | "year" | "weekend";

const UNITS: ReadonlyArray<readonly [RegExp, Unit]> = [
  [/^(день|дня|дней|дню|дне|days?)$/, "day"],
  [/^(недел[яюиеь]|недель|weeks?)$/, "week"],
  [/^(месяц|месяца|месяцев|месяце|месяцу|months?)$/, "month"],
  [/^(год|года|лет|году|years?)$/, "year"],
  [/^(выходные|выходных|выходным|weekends?)$/, "weekend"],
];

const unitOf = (word: string): Unit | null =>
  UNITS.find(([pattern]) => pattern.test(word))?.[1] ?? null;

function modifierOf(word: string): -1 | 0 | 1 | null {
  if (/^(эт(а|у|от|ой|ом|и|их|о)|текущ\S*|this|current)$/.test(word)) return 0;
  if (/^(следующ\S*|будущ\S*|next)$/.test(word)) return 1;
  if (/^(прошл\S*|предыдущ\S*|last|previous|past)$/.test(word)) return -1;
  return null;
}

function stepped(unit: Unit, today: string, steps: number): Period {
  switch (unit) {
    case "day":
      return { view: "day", date: shiftDays(today, steps) };
    case "week":
      return { view: "week", date: shiftDays(today, steps * 7) };
    case "month":
      return { view: "month", date: shiftMonths(today, steps) };
    case "year":
      return { view: "year", date: shiftMonths(today, steps * 12) };
    case "weekend": {
      // on Sunday the weekend is already running, so "this one" starts the day before
      const day = weekdayOf(today);
      const saturday = shiftDays(today, day === 0 ? -1 : 6 - day);
      return { view: "threeDays", date: shiftDays(saturday, steps * 7) };
    }
    default:
      return unit satisfies never;
  }
}

function weekdayPeriod(day: number, today: string, modifier: -1 | 0 | 1 | null): Period {
  const ahead = (day - weekdayOf(today) + 7) % 7;
  if (modifier === -1) return { view: "day", date: shiftDays(today, ahead === 0 ? -7 : ahead - 7) };
  const forward = modifier === 1 && ahead === 0 ? 7 : ahead;
  return { view: "day", date: shiftDays(today, forward) };
}

/** A month or a day of a month without a year means the nearest one that has not passed */
function monthPeriod(
  month: number,
  day: number | null,
  year: number | null,
  today: string,
  modifier: -1 | 0 | 1 | null,
): Period | null {
  const thisYear = Number(today.slice(0, 4));
  const mark = `${pad(month)}-${pad(day ?? 1)}`;
  const now = day === null ? `${today.slice(5, 7)}-01` : today.slice(5);
  const resolved =
    year ??
    (modifier === -1
      ? mark < now
        ? thisYear
        : thisYear - 1
      : mark > now || (mark === now && modifier !== 1)
        ? thisYear
        : thisYear + 1);
  const date = dateOf(resolved, month, day ?? 1);
  return date ? { view: day === null ? "month" : "day", date } : null;
}

const monthOf = (word: string): number | null => {
  const index = MONTHS.findIndex((pattern) => pattern.test(word));
  return index < 0 ? null : index + 1;
};

const numberOf = (word: string, max: number): number | null => {
  if (!/^\d{1,4}$/.test(word)) return null;
  const value = Number(word);
  return value <= max ? value : null;
};

function numeric(text: string, today: string): Period | null {
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(text);
  if (iso) {
    const date = dateOf(Number(iso[1]), Number(iso[2]), Number(iso[3]));
    return date ? { view: "day", date } : null;
  }
  const dotted = /^(\d{1,2})\.(\d{1,2})(?:\.(\d{4}))?$/.exec(text);
  if (dotted)
    return monthPeriod(
      Number(dotted[2]),
      Number(dotted[1]),
      dotted[3] ? Number(dotted[3]) : null,
      today,
      null,
    );
  if (/^(19[7-9]\d|2[01]\d\d)$/.test(text)) return { view: "year", date: `${text}-01-01` };
  return null;
}

/** The words of a phrase without the prepositions and the filler that change nothing */
const wordsOf = (text: string): string[] =>
  text
    .toLowerCase()
    .replaceAll("ё", "е")
    .replace(/[,!?]/g, " ")
    .replace(/(\d)(st|nd|rd|th|-?го|-?е)\b/g, "$1")
    .split(/\s+/)
    .filter((word) => !/^(|в|во|на|за|к|ко|the|on|at|of|г\.?|года?\.?)$/.test(word));

/** null when the words say nothing about time */
export function parsePeriod(text: string, today: string): Period | null {
  const raw = text.toLowerCase().replaceAll("ё", "е").trim();
  if (raw === "" || raw.length > 60) return null;
  const whole = DAY_WORDS.find(([pattern]) => pattern.test(raw));
  if (whole) return { view: "day", date: shiftDays(today, whole[1]) };
  const year = /^(?:в |in )?(\d{4})(?: ?год[уа]?| ?г\.?)?$/.exec(raw);
  if (year) return numeric(year[1] ?? "", today);

  // "через 3 недели", "in 3 weeks", "2 месяца назад", "2 months ago"
  const relative = /^(через|in)? ?(\d{1,3})? ?([a-zа-я]+)( назад| ago)?$/.exec(raw);
  if (relative && (relative[1] !== undefined || relative[4] !== undefined)) {
    const unit = unitOf(relative[3] ?? "");
    if (unit && unit !== "weekend") {
      const count = Number(relative[2] ?? 1);
      return stepped(unit, today, relative[4] === undefined ? count : -count);
    }
  }

  const words = wordsOf(raw);
  if (words.length === 0 || words.length > 4) return null;
  if (words.length === 1) {
    const [word = ""] = words;
    const day = DAY_WORDS.find(([pattern]) => pattern.test(word));
    if (day) return { view: "day", date: shiftDays(today, day[1]) };
    const parsed = numeric(word, today);
    if (parsed) return parsed;
  }

  let modifier: -1 | 0 | 1 | null = null;
  const rest: string[] = [];
  for (const word of words) {
    const found: -1 | 0 | 1 | null = modifierOf(word);
    if (found !== null && modifier === null) modifier = found;
    else rest.push(word);
  }

  if (rest.length === 1) {
    const [word = ""] = rest;
    const unit = unitOf(word);
    // a bare "неделя" means the current one; a bare "день" names nothing
    if (unit)
      return unit === "day" && modifier === null ? null : stepped(unit, today, modifier ?? 0);
    const weekday = WEEKDAYS.findIndex((pattern) => pattern.test(word));
    if (weekday >= 0) return weekdayPeriod(weekday, today, modifier);
    const month = monthOf(word);
    return month === null ? null : monthPeriod(month, null, null, today, modifier);
  }

  // "15 марта", "march 15", "март 2027", "15 марта 2027"
  const monthAt = rest.findIndex((word) => monthOf(word) !== null);
  const month = monthOf(rest[monthAt] ?? "");
  if (monthAt < 0 || month === null) return null;
  let day: number | null = null;
  let named: number | null = null;
  for (const [index, word] of rest.entries()) {
    if (index === monthAt) continue;
    const asDay = numberOf(word, 31);
    if (/^\d{4}$/.test(word) && named === null) named = Number(word);
    else if (asDay !== null && asDay > 0 && day === null) day = asDay;
    else return null;
  }
  return monthPeriod(month, day, named, today, modifier);
}
