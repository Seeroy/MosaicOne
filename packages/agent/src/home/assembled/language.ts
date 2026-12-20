import { isRecord } from "../../is-record.ts";
import { utcToLocal } from "@mosaic/sdk";
import { z } from "zod";
import { WIDGET_LIMITS } from "./limits.ts";

// paths, conditions, relative dates and {path|format}, nothing is ever evaluated (ADR-0049)

const SEGMENT = /^(?:[A-Za-z_][A-Za-z0-9_]{0,40}|\d{1,4})$/;
const MAX_SEGMENTS = 8;
const FORBIDDEN: ReadonlySet<string> = new Set(["__proto__", "prototype", "constructor"]);

const isPath = (path: string): boolean => {
  const segments = path.split(".");
  return (
    !/^\d/.test(path) &&
    segments.length <= MAX_SEGMENTS &&
    segments.every((segment) => SEGMENT.test(segment) && !FORBIDDEN.has(segment))
  );
};

export const PathSchema = z
  .string()
  .max(120)
  .refine(isPath, { message: "Not a path: names and indexes joined by dots" });

const isList = (value: unknown): value is unknown[] => Array.isArray(value);

/** What stands at a path; only own properties of plain data are ever read */
export function resolvePath(root: unknown, path: string): unknown {
  let current = root;
  for (const segment of path.split(".")) {
    if (FORBIDDEN.has(segment)) return undefined;
    if (isList(current)) current = /^\d+$/.test(segment) ? current[Number(segment)] : undefined;
    else if (isRecord(current) && Object.hasOwn(current, segment)) current = current[segment];
    else return undefined;
  }
  return current;
}

const TEXT_FORMATS = ["number", "integer", "minor", "date", "time", "datetime"] as const;
type TextFormat = (typeof TEXT_FORMATS)[number];

type TextPart = { text: string } | { path: string; format: TextFormat | null };

const PLACEHOLDER = /\{([^{}]*)\}/g;

/** The parts of a text with substitutions, null when it is not written in the language */
export function parseText(template: string): TextPart[] | null {
  const parts: TextPart[] = [];
  let last = 0;
  let placeholders = 0;
  const literal = (text: string): boolean => {
    if (/[{}]/.test(text)) return false;
    if (text !== "") parts.push({ text });
    return true;
  };
  for (const match of template.matchAll(PLACEHOLDER)) {
    if (!literal(template.slice(last, match.index))) return null;
    const [path = "", format, ...rest] = (match[1] ?? "").split("|");
    const known = TEXT_FORMATS.find((candidate) => candidate === format);
    if (rest.length > 0 || !isPath(path) || (format !== undefined && !known)) return null;
    placeholders += 1;
    parts.push({ path, format: known ?? null });
    last = match.index + match[0].length;
  }
  if (placeholders > WIDGET_LIMITS.placeholders || !literal(template.slice(last))) return null;
  return parts;
}

export const TextSchema = z
  .string()
  .min(1)
  .max(WIDGET_LIMITS.textChars)
  .refine((template) => parseText(template) !== null, {
    message: "A substitution is written {path} or {path|format}",
  });

export interface Locale {
  locale: string;
  timeZone: string;
}

export function numberOf(value: unknown): number | null {
  if (typeof value === "number") return Number.isFinite(value) ? value : null;
  if (typeof value !== "string" || value.trim() === "") return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
}

export const formatNumber = (value: number, locale: string, digits = 2): string =>
  new Intl.NumberFormat(locale, { maximumFractionDigits: digits }).format(value);

const DATE_PARTS = {
  date: { day: "numeric", month: "short" },
  time: { hour: "2-digit", minute: "2-digit" },
  datetime: { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" },
} as const satisfies Record<string, Intl.DateTimeFormatOptions>;

const ZONED = /T.*(?:Z|[+-]\d{2}:?\d{2})$/;
const WALL = /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d+)?)?)?$/;

function formatMoment(value: unknown, format: keyof typeof DATE_PARTS, at: Locale): string {
  if (typeof value !== "string") return "";
  const zoned = ZONED.test(value);
  if (!zoned && !WALL.test(value)) return "";
  // a time without a zone is already the owner's wall clock and must not be moved
  const instant = new Date(zoned ? value : `${value.length === 10 ? `${value}T00:00` : value}Z`);
  if (Number.isNaN(instant.getTime())) return "";
  return new Intl.DateTimeFormat(at.locale, {
    ...DATE_PARTS[format],
    timeZone: zoned ? at.timeZone : "UTC",
  }).format(instant);
}

export function formatValue(value: unknown, format: TextFormat | null, at: Locale): string {
  switch (format) {
    case null:
      if (typeof value === "string") return value;
      if (typeof value === "number") return formatNumber(value, at.locale);
      return typeof value === "boolean" ? String(value) : "";
    case "number":
    case "integer":
    case "minor": {
      const number = numberOf(value);
      if (number === null) return "";
      return format === "minor"
        ? formatNumber(number / 100, at.locale)
        : formatNumber(number, at.locale, format === "integer" ? 0 : 2);
    }
    case "date":
    case "time":
    case "datetime":
      return formatMoment(value, format, at);
    default:
      return format satisfies never;
  }
}

export const clip = (text: string, limit: number): string =>
  text.length <= limit ? text : `${text.slice(0, limit - 3)}...`;

export function fillText(template: string, root: unknown, at: Locale, limit: number): string {
  const filled = (parseText(template) ?? [])
    .map((part) =>
      "text" in part ? part.text : formatValue(resolvePath(root, part.path), part.format, at),
    )
    .join("");
  return clip(filled.trim(), limit);
}

/** A day counted from today, so that arguments and conditions stay true tomorrow */
const DateRefSchema = z.strictObject({
  $date: z.enum(["today", "weekStart", "monthStart"]),
  days: z.number().int().min(-366).max(366).optional(),
});

type DateRef = z.output<typeof DateRefSchema>;

function dayOf(ref: DateRef, now: Date, timeZone: string): string {
  const day = new Date(`${utcToLocal(now, timeZone).slice(0, 10)}T00:00:00Z`);
  switch (ref.$date) {
    case "today":
      break;
    case "weekStart":
      day.setUTCDate(day.getUTCDate() - ((day.getUTCDay() + 6) % 7));
      break;
    case "monthStart":
      day.setUTCDate(1);
      break;
    default:
      ref.$date satisfies never;
  }
  day.setUTCDate(day.getUTCDate() + (ref.days ?? 0));
  return day.toISOString().slice(0, 10);
}

/** The arguments of a call with every `{"$date": ...}` turned into the day it names */
export function fillDates(value: unknown, now: Date, timeZone: string): unknown {
  if (isList(value)) return value.map((item) => fillDates(item, now, timeZone));
  if (!isRecord(value)) return value;
  const ref = DateRefSchema.safeParse(value);
  if (ref.success) return dayOf(ref.data, now, timeZone);
  return Object.fromEntries(
    Object.entries(value).map(([key, inner]) => [key, fillDates(inner, now, timeZone)]),
  );
}

const MAX_DEPTH = 5;

/** Whether every key of the arguments is plain, and every `$` key is part of a well formed date */
export function validArguments(value: unknown, depth = 0): boolean {
  if (depth > MAX_DEPTH) return false;
  if (isList(value)) return value.every((item) => validArguments(item, depth + 1));
  if (!isRecord(value)) return true;
  const keys = Object.keys(value);
  if (keys.some((key) => key.startsWith("$"))) return DateRefSchema.safeParse(value).success;
  return (
    !keys.some((key) => FORBIDDEN.has(key)) &&
    Object.values(value).every((inner) => validArguments(inner, depth + 1))
  );
}

const CONDITION_OPS = [
  "eq",
  "ne",
  "gt",
  "gte",
  "lt",
  "lte",
  "contains",
  "exists",
  "missing",
] as const;

export const ConditionSchema = z.object({
  /** a path inside one item of the list */
  field: PathSchema,
  op: z.enum(CONDITION_OPS),
  value: z
    .union([z.string().max(100), z.number(), z.boolean(), z.null(), DateRefSchema])
    .optional(),
});

export type Condition = z.output<typeof ConditionSchema>;

const order = (left: unknown, right: unknown): number | null => {
  if (typeof left === "number" && typeof right === "number") return left - right;
  return typeof left === "string" && typeof right === "string" ? left.localeCompare(right) : null;
};

export function matches(item: unknown, condition: Condition, now: Date, timeZone: string): boolean {
  const found = resolvePath(item, condition.field);
  const wanted =
    typeof condition.value === "object" && condition.value !== null
      ? dayOf(condition.value, now, timeZone)
      : condition.value;
  const compared = order(found, wanted);
  switch (condition.op) {
    case "exists":
      return found !== undefined && found !== null;
    case "missing":
      return found === undefined || found === null;
    case "eq":
      return found === wanted;
    case "ne":
      return found !== wanted;
    case "gt":
      return compared !== null && compared > 0;
    case "gte":
      return compared !== null && compared >= 0;
    case "lt":
      return compared !== null && compared < 0;
    case "lte":
      return compared !== null && compared <= 0;
    case "contains":
      if (isList(found)) return found.includes(wanted);
      return (
        typeof found === "string" &&
        typeof wanted === "string" &&
        found.toLowerCase().includes(wanted.toLowerCase())
      );
    default:
      return condition.op satisfies never;
  }
}

export const SortSchema = z.object({ by: PathSchema, desc: z.boolean().optional() });

const absent = (value: unknown): number => (value === undefined || value === null ? 1 : 0);

export function sortItems(items: readonly unknown[], sort: z.output<typeof SortSchema>): unknown[] {
  const direction = sort.desc === true ? -1 : 1;
  return items.toSorted((a, b) => {
    const left = resolvePath(a, sort.by);
    const right = resolvePath(b, sort.by);
    // an item without the field goes last in both directions
    return absent(left) - absent(right) || (order(left, right) ?? 0) * direction;
  });
}
