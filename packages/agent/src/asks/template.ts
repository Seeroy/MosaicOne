import { parsePhrase, utcToLocal } from "@mosaic/scheduler";
import type { JsonValue } from "@mosaic/sdk";
import { z } from "zod";

const Plain = z.record(z.string(), z.unknown());
const Json = z.json();

/** The fields of a record: what went into the tool, overridden by what it answered */
export function recordValues(input: unknown, result: unknown): Record<string, JsonValue> {
  const merged = { ...Plain.catch({}).parse(input), ...Plain.catch({}).parse(result) };
  return Object.fromEntries(
    Object.entries(merged).flatMap(([name, value]) => {
      const parsed = Json.safeParse(value);
      return parsed.success ? [[name, parsed.data]] : [];
    }),
  );
}

export function present(value: unknown): boolean {
  if (value === undefined || value === null || value === "") return false;
  return !Array.isArray(value) || value.length > 0;
}

const PLACEHOLDER = /\{([A-Za-z][A-Za-z0-9_]*)\}/g;

/** `{field}` replaced by the value of the record; null when one of them has no text to give */
export function fillTemplate(
  template: string,
  values: Readonly<Record<string, unknown>>,
): string | null {
  let whole = true;
  const text = template.replace(PLACEHOLDER, (_match, name: string) => {
    const value = values[name];
    if (typeof value === "string" && value !== "") return value;
    if (typeof value === "number") return String(value);
    whole = false;
    return "";
  });
  return whole ? text : null;
}

/** The inputs a map of templates gives; one whose value is missing is left out */
export function fillInputs(
  map: Readonly<Record<string, string>>,
  values: Readonly<Record<string, unknown>>,
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(map).flatMap(([name, template]) => {
      const text = fillTemplate(template, values);
      return text === null ? [] : [[name, text]];
    }),
  );
}

const DAYS: Readonly<Record<string, number>> = { $today: 0, $tomorrow: 1, $week: 7 };

/** A ready answer such as `$tomorrow`, as a day on the owner's calendar */
export function dayOfChoice(value: string, timeZone: string, now: Date): string {
  const shift = DAYS[value];
  if (shift === undefined) return value;
  const day = new Date(`${utcToLocal(now, timeZone).slice(0, 10)}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate() + shift);
  return day.toISOString().slice(0, 10);
}

/** An answer typed by hand, read without a model; null when it is not what the field takes */
export function readAnswer(
  type: "text" | "number" | "date",
  text: string,
  timeZone: string,
  now: Date,
): string | number | null {
  const answer = text.trim();
  if (answer === "") return null;
  switch (type) {
    case "text":
      return answer;
    case "number": {
      const number = Number(answer.replace(",", ".").replace(/\s+/g, ""));
      return Number.isFinite(number) ? number : null;
    }
    case "date":
      if (/^\d{4}-\d{2}-\d{2}$/.test(answer)) return answer;
      return parsePhrase(answer, now, timeZone)?.date ?? null;
    default:
      return type satisfies never;
  }
}
