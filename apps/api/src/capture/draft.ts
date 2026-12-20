import { toLocale } from "@mosaic/i18n";
import type { CaptureItem, CapturePreset } from "@mosaic/telegram";
import { utcToLocal, parsePhrase } from "@mosaic/scheduler";

// picks the module tool and its input for a text without a model (docs/spec.md 6.12)

export const CAPTURE_TOOLS = {
  note: "notes.create",
  task: "tasks.create",
  reminder: "reminders.create",
} as const satisfies Record<CaptureItem, string>;

/** A day named without a time means the morning */
const MORNING = "09:00";
const EVENING = "19:00";
const NOTE_TITLE = 200;
const TASK_TITLE = 300;
const REMINDER_TEXT = 500;
const LONG_TEXT = 20_000;

export type CaptureDraft =
  | {
      kind: "call";
      tool: string;
      input: Record<string, string>;
      title: string;
      /** `YYYY-MM-DD` or `YYYY-MM-DDTHH:mm` on the owner's wall clock; null when nothing was dated */
      when: string | null;
    }
  /** a reminder cannot be made without a time in the future */
  | { kind: "needs_date"; title: string };

const cut = (text: string, max: number): string =>
  text.length <= max ? text : `${text.slice(0, max - 3).trimEnd()}...`;

const firstLine = (text: string): string =>
  text.split("\n").find((line) => line.trim() !== "") ?? "";

export function draftCapture(
  item: CaptureItem,
  raw: string,
  options: { now: Date; timeZone: string; at?: string | undefined },
): CaptureDraft {
  const text = cut(raw.trim(), LONG_TEXT);
  const line = firstLine(text).trim();
  switch (item) {
    case "note": {
      const title = cut(line, NOTE_TITLE);
      return {
        kind: "call",
        tool: CAPTURE_TOOLS.note,
        input: { title, body: text },
        title,
        when: null,
      };
    }
    case "task": {
      const phrase = parsePhrase(line, options.now, options.timeZone);
      const title = cut(phrase?.rest || line, TASK_TITLE);
      const dueOn = options.at?.slice(0, 10) ?? phrase?.date ?? null;
      return {
        kind: "call",
        tool: CAPTURE_TOOLS.task,
        // the owner's words are kept whenever the title is not exactly them
        input: { title, ...(title !== text && { notes: text }), ...(dueOn && { dueOn }) },
        title,
        when: dueOn,
      };
    }
    case "reminder": {
      const phrase = parsePhrase(text, options.now, options.timeZone);
      const title = cut(phrase?.rest || text, REMINDER_TEXT);
      const at = options.at ?? (phrase && `${phrase.date}T${phrase.time ?? MORNING}`);
      if (!at || at <= utcToLocal(options.now, options.timeZone).slice(0, 16))
        return { kind: "needs_date", title };
      return {
        kind: "call",
        tool: CAPTURE_TOOLS.reminder,
        input: { text: title, at },
        title,
        when: at,
      };
    }
    default:
      return item satisfies never;
  }
}

const dayAfter = (day: string, days: number): string => {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
};

export function presetTime(preset: CapturePreset, now: Date, timeZone: string): string {
  const local = utcToLocal(now, timeZone).slice(0, 16);
  const today = local.slice(0, 10);
  switch (preset) {
    case "evening": {
      const tonight = `${today}T${EVENING}`;
      return tonight > local ? tonight : `${dayAfter(today, 1)}T${EVENING}`;
    }
    case "hour":
      return utcToLocal(new Date(now.getTime() + 60 * 60 * 1000), timeZone).slice(0, 16);
    case "tomorrow":
      return `${dayAfter(today, 1)}T${MORNING}`;
    case "week":
      return `${dayAfter(today, 7)}T${MORNING}`;
    default:
      return preset satisfies never;
  }
}

/** The date a reply to "when?" names; null when it names none or one that has passed */
export function readDate(reply: string, now: Date, timeZone: string): string | null {
  const phrase = parsePhrase(reply, now, timeZone);
  if (!phrase) return null;
  const at = `${phrase.date}T${phrase.time ?? MORNING}`;
  return at > utcToLocal(now, timeZone).slice(0, 16) ? at : null;
}

/** the wall clock is already in the owner's zone, so it is formatted as UTC */
export function wordWhen(when: string, language: string): string {
  const timed = when.length > 10;
  return new Intl.DateTimeFormat(toLocale(language), {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
    ...(timed && { hour: "2-digit", minute: "2-digit" }),
  }).format(new Date(timed ? `${when}:00Z` : `${when}T00:00:00Z`));
}
