import { addDays, isLocalDateTime, utcToLocal } from "@mosaic/sdk";

// Dates and times in what the owner types, read without a model (spec 6.12): Russian and English

export interface PhraseDate {
  /** `YYYY-MM-DD` on the owner's wall clock */
  date: string;
  /** `HH:mm`; null when the phrase names only a day */
  time: string | null;
  /** the text without the words that were read as a date, for the title of what gets created */
  rest: string;
}

// `\b` knows only Latin letters, so the edges of a word are spelled out
const START = "(?<![\\p{L}\\p{N}])";
const END = "(?![\\p{L}\\p{N}])";
const word = (source: string): RegExp => new RegExp(`${START}(?:${source})${END}`, "iu");

const MINUTE = 60_000;
const UNITS: ReadonlyArray<{ pattern: string; ms: number }> = [
  { pattern: "минут[уы]?|мин|minutes?|mins?", ms: MINUTE },
  { pattern: "час(?:а|ов)?|ч|hours?|hrs?", ms: 60 * MINUTE },
  { pattern: "дн(?:я|ей)|день|days?", ms: 24 * 60 * MINUTE },
  { pattern: "недел[юиь]|weeks?", ms: 7 * 24 * 60 * MINUTE },
];
const UNIT = UNITS.map((unit) => unit.pattern).join("|");

const OFFSET = word(`(?:через|in)\\s+(?:(\\d{1,3}|an?|one|одну|один)\\s+)?(${UNIT})`);
const HALF_HOUR = word("через\\s+полчаса|in\\s+half\\s+an\\s+hour");

const DAY_WORDS: ReadonlyArray<{ pattern: RegExp; days: number }> = [
  {
    pattern: word("послезавтра|the\\s+day\\s+after\\s+tomorrow|day\\s+after\\s+tomorrow"),
    days: 2,
  },
  { pattern: word("завтра|tomorrow"), days: 1 },
  { pattern: word("сегодня|today"), days: 0 },
];

// Monday is 1, as in ISO 8601
const WEEKDAYS: ReadonlyArray<string> = [
  "понедельник|monday",
  "вторник|tuesday",
  "сред[ау]|wednesday",
  "четверг|thursday",
  "пятниц[ау]|friday",
  "суббот[ау]|saturday",
  "воскресенье|sunday",
];

const MONTHS: ReadonlyArray<string> = [
  "января|january|jan",
  "февраля|february|feb",
  "марта|march|mar",
  "апреля|april|apr",
  "мая|may",
  "июня|june|jun",
  "июля|july|jul",
  "августа|august|aug",
  "сентября|september|sep",
  "октября|october|oct",
  "ноября|november|nov",
  "декабря|december|dec",
];
const MONTH = MONTHS.join("|");
const DAY_MONTH = word(`(\\d{1,2})(?:-?го)?\\s+(${MONTH})(?:\\s+(\\d{4}))?`);
const MONTH_DAY = word(`(${MONTH})\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,?\\s+(\\d{4}))?`);
const NUMERIC = word("(\\d{1,2})\\.(\\d{1,2})(?:\\.(\\d{4}))?");
const ISO = word("(\\d{4})-(\\d{2})-(\\d{2})");

const HALF = "утра|дня|вечера|ночи|a\\.?m\\.?|p\\.?m\\.?";
const CLOCK = word(
  `(?:(?:в|во|к|at)\\s+)(\\d{1,2})(?:[:.](\\d{2}))?(?:\\s*(?:часов|часа|час))?(?:\\s*(${HALF}))?`,
);
const BARE_CLOCK = word(`(\\d{1,2}):(\\d{2})(?:\\s*(${HALF}))?`);
const BARE_HALF = word("(\\d{1,2})\\s*(a\\.?m\\.?|p\\.?m\\.?)");
const PART_OF_DAY: ReadonlyArray<{ pattern: RegExp; time: string }> = [
  { pattern: word("утром|in\\s+the\\s+morning"), time: "09:00" },
  { pattern: word("дн[её]м|in\\s+the\\s+afternoon"), time: "14:00" },
  { pattern: word("вечером|in\\s+the\\s+evening|tonight"), time: "19:00" },
  { pattern: word("ночью|at\\s+night"), time: "23:00" },
];

const pad = (value: number): string => String(value).padStart(2, "0");

const weekdayOf = (date: string): number => new Date(`${date}T00:00:00Z`).getUTCDay() || 7;

const monthNumber = (name: string): number =>
  MONTHS.findIndex((forms) => new RegExp(`^(?:${forms})$`, "iu").test(name)) + 1;

interface Found<T> {
  value: T;
  /** the matched words, to be cut out of the rest */
  match: string;
}

/** A calendar day named without a year is the next such day, today included */
function calendarDay(today: string, month: number, day: number, year?: number): string | null {
  const build = (y: number): string => `${y}-${pad(month)}-${pad(day)}`;
  const thisYear = Number(today.slice(0, 4));
  const candidate = build(year ?? thisYear);
  if (!isLocalDateTime(`${candidate}T00:00`)) return null;
  if (year !== undefined || candidate >= today) return candidate;
  const next = build(thisYear + 1);
  return isLocalDateTime(`${next}T00:00`) ? next : null;
}

function findDay(text: string, today: string): Found<string> | null {
  for (const { pattern, days } of DAY_WORDS) {
    const match = pattern.exec(text);
    if (match) return { value: addDays(today, days), match: match[0] };
  }
  const weekday = word(
    `(?:(?:в|во|on|next|this|в\\s+следующ(?:ий|ую|ее))\\s+)?(${WEEKDAYS.join("|")})`,
  ).exec(text);
  if (weekday?.[1]) {
    const named = weekday[1];
    const target =
      WEEKDAYS.findIndex((forms) => new RegExp(`^(?:${forms})$`, "iu").test(named)) + 1;
    // the same weekday as today means the one a week from now
    const ahead = (target - weekdayOf(today) + 7) % 7 || 7;
    return { value: addDays(today, ahead), match: weekday[0] };
  }
  const iso = ISO.exec(text);
  const dayMonth = DAY_MONTH.exec(text);
  const monthDay = MONTH_DAY.exec(text);
  const numeric = NUMERIC.exec(text);
  const named = iso
    ? { match: iso[0], year: iso[1], month: Number(iso[2]), day: Number(iso[3]) }
    : dayMonth
      ? {
          match: dayMonth[0],
          year: dayMonth[3],
          month: monthNumber(dayMonth[2] ?? ""),
          day: Number(dayMonth[1]),
        }
      : monthDay
        ? {
            match: monthDay[0],
            year: monthDay[3],
            month: monthNumber(monthDay[1] ?? ""),
            day: Number(monthDay[2]),
          }
        : numeric
          ? {
              match: numeric[0],
              year: numeric[3],
              month: Number(numeric[2]),
              day: Number(numeric[1]),
            }
          : null;
  if (!named) return null;
  const date = calendarDay(
    today,
    named.month,
    named.day,
    named.year === undefined ? undefined : Number(named.year),
  );
  return date === null ? null : { value: date, match: named.match };
}

function clockOf(hours: number, minutes: number, half: string | undefined): string | null {
  const mark = half?.toLowerCase().replaceAll(".", "");
  let hour = hours;
  if (mark === "pm" || mark === "вечера" || mark === "дня") {
    if (hour < 12) hour += 12;
  } else if ((mark === "am" || mark === "ночи" || mark === "утра") && hour === 12) hour = 0;
  return hour < 24 && minutes < 60 ? `${pad(hour)}:${pad(minutes)}` : null;
}

function findTime(text: string): Found<string> | null {
  for (const pattern of [CLOCK, BARE_CLOCK]) {
    const match = pattern.exec(text);
    if (!match) continue;
    const time = clockOf(Number(match[1]), Number(match[2] ?? 0), match[3]);
    if (time) return { value: time, match: match[0] };
  }
  const half = BARE_HALF.exec(text);
  if (half) {
    const time = clockOf(Number(half[1]), 0, half[2]);
    if (time) return { value: time, match: half[0] };
  }
  for (const { pattern, time } of PART_OF_DAY) {
    const match = pattern.exec(text);
    if (match) return { value: time, match: match[0] };
  }
  return null;
}

const without = (text: string, matches: readonly string[]): string =>
  matches
    .reduce((rest, match) => rest.replace(match, " "), text)
    .replace(/\s+/g, " ")
    .replace(/^[\s,.;:–—-]+|[\s,;:–—-]+$/g, "")
    .trim();

/** Reads a date and a time out of a phrase; null when it names neither, so the owner gets a form instead */
export function parsePhrase(text: string, now: Date, timeZone: string): PhraseDate | null {
  const local = utcToLocal(now, timeZone);
  const today = local.slice(0, 10);

  const half = HALF_HOUR.exec(text);
  const offset = half ? null : OFFSET.exec(text);
  if (half || offset) {
    const unit = offset?.[2] ?? "";
    const size = UNITS.find((item) => new RegExp(`^(?:${item.pattern})$`, "iu").test(unit))?.ms;
    const count = offset?.[1] && /^\d+$/.test(offset[1]) ? Number(offset[1]) : 1;
    const ms = half ? 30 * MINUTE : count * (size ?? 0);
    const then = utcToLocal(new Date(now.getTime() + ms), timeZone);
    const matched = (half ?? offset)?.[0] ?? "";
    // "in 3 days" names a day, "in 2 hours" a moment
    if ((size ?? 0) < 24 * 60 * MINUTE || half) {
      return { date: then.slice(0, 10), time: then.slice(11), rest: without(text, [matched]) };
    }
    const time = findTime(text.replace(matched, " "));
    return {
      date: then.slice(0, 10),
      time: time?.value ?? null,
      rest: without(text, [matched, ...(time ? [time.match] : [])]),
    };
  }

  const day = findDay(text, today);
  // the day is cut first, so that "15.12" is not read again as a clock
  const time = findTime(day ? text.replace(day.match, " ") : text);
  if (!day && !time) return null;
  const date = day?.value ?? (time && time.value <= local.slice(11) ? addDays(today, 1) : today);
  return {
    date,
    time: time?.value ?? null,
    rest: without(
      text,
      [day?.match, time?.match].filter((part) => part !== undefined),
    ),
  };
}
