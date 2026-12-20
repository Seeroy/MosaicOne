import type { SecretBox } from "@mosaic/core";
import { z } from "zod";

/** a header, env variable or command argument the owner may fill in */
export const ServerFieldSchema = z.object({
  name: z.string(),
  description: z.string(),
  required: z.boolean(),
  secret: z.boolean(),
  target: z.enum(["header", "env", "arg"]),
  /** the option an argument goes after; a positional one has none */
  flag: z.string().optional(),
  /** a header such as `Bearer {token}`: the value takes the place of the braces */
  template: z.string().optional(),
  default: z.string().optional(),
});
export type ServerField = z.output<typeof ServerFieldSchema>;

export type Values = Record<string, string>;

const ValuesSchema = z.record(z.string(), z.string());

export function openValues(box: SecretBox, sealed: string | null): Values {
  return sealed === null ? {} : ValuesSchema.parse(JSON.parse(box.open(sealed).plain));
}

export const sealValues = (box: SecretBox, values: Values): string | null =>
  Object.keys(values).length === 0 ? null : box.seal(JSON.stringify(values));

/** The values after a change: null or an empty text clears one, names nobody declared are dropped */
export function mergedValues(
  current: Values,
  changes: Record<string, string | null>,
  declared: ReadonlyArray<{ name: string }>,
): Values {
  const names = new Set(declared.map((field) => field.name));
  const next = new Map(Object.entries(current));
  for (const [name, value] of Object.entries(changes)) {
    if (value === null || value === "") next.delete(name);
    else next.set(name, value);
  }
  return Object.fromEntries([...next].filter(([name]) => names.has(name)));
}

export const missingFields = (fields: readonly ServerField[], values: Values): string[] =>
  fields
    .filter((field) => field.required && !values[field.name] && !field.default)
    .map((field) => field.name);

const valueOf = (field: ServerField, values: Values): string | undefined =>
  values[field.name] ?? field.default;

export function headersOf(fields: readonly ServerField[], values: Values): Record<string, string> {
  return Object.fromEntries(
    fields.flatMap((field) => {
      const value = valueOf(field, values);
      if (field.target !== "header" || value === undefined) return [];
      // a value typed by the owner goes into the template, a default is already whole
      const text =
        field.template && values[field.name] !== undefined
          ? field.template.replace(/\{[^}]*\}/, () => value)
          : value;
      return [[field.name, text]];
    }),
  );
}

export const envOf = (fields: readonly ServerField[], values: Values): Record<string, string> =>
  Object.fromEntries(
    fields.flatMap((field) => {
      const value = valueOf(field, values);
      return field.target === "env" && value !== undefined ? [[field.name, value]] : [];
    }),
  );

export const argumentsOf = (fields: readonly ServerField[], values: Values): string[] =>
  fields.flatMap((field) => {
    const value = valueOf(field, values);
    if (field.target !== "arg" || value === undefined) return [];
    return field.flag ? [field.flag, value] : [value];
  });

/** The texts to hide wherever the answers of a server or a script could repeat them */
export const secretTexts = (values: Values): string[] => Object.values(values);
