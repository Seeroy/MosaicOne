import { z } from "zod";

/** One control of a `form` node and of the editor of a draft; the kind says which input draws it */
export const FIELD_KINDS = [
  "text",
  "textarea",
  "number",
  "boolean",
  "select",
  "date",
  "time",
  /** a wall-clock moment, `YYYY-MM-DDTHH:mm` */
  "datetime",
  "tags",
] as const;
export type FieldKind = (typeof FIELD_KINDS)[number];

export const FieldValueSchema = z.union([z.string(), z.number(), z.boolean(), z.array(z.string())]);
export type FieldValue = z.output<typeof FieldValueSchema>;

export const FormFieldSchema = z.object({
  /** the key of the input the value goes into */
  name: z.string().min(1),
  label: z.string().min(1),
  kind: z.enum(FIELD_KINDS),
  value: FieldValueSchema.optional(),
  required: z.boolean().optional(),
  /** an empty field is sent as `null` instead of being left out */
  nullable: z.boolean().optional(),
  options: z.array(z.object({ value: z.string(), label: z.string() })).optional(),
  hint: z.string().optional(),
});
export type FormField = z.output<typeof FormFieldSchema>;

const Described = z.looseObject({
  type: z.union([z.string(), z.array(z.string())]).optional(),
  format: z.string().optional(),
  enum: z.array(z.unknown()).optional(),
  maxLength: z.number().optional(),
  title: z.string().optional(),
  anyOf: z.array(z.unknown()).optional(),
  items: z.unknown().optional(),
});

const ObjectSchema = z.looseObject({
  type: z.literal("object"),
  properties: z.record(z.string(), z.unknown()),
  required: z.array(z.string()).optional(),
});

const NullSchema = z.looseObject({ type: z.literal("null") });

// past this a string is a paragraph, not a line
const LONG_TEXT = 200;

interface Shape {
  kind: FieldKind;
  nullable: boolean;
  options?: string[] | undefined;
}

const shape = (kind: FieldKind): Shape => ({ kind, nullable: false });

function shapeOf(raw: unknown): Shape | null {
  const parsed = Described.safeParse(raw);
  if (!parsed.success) return null;
  const schema = parsed.data;
  if (schema.anyOf) {
    const kinds = schema.anyOf.filter((option) => !NullSchema.safeParse(option).success);
    const only = kinds.length === 1 ? shapeOf(kinds[0]) : null;
    return only ? { ...only, nullable: kinds.length < schema.anyOf.length } : null;
  }
  const options = schema.enum?.filter((value) => typeof value === "string");
  if (options && options.length > 0) return { ...shape("select"), options };
  switch (schema.type) {
    case "boolean":
      return shape("boolean");
    case "number":
    case "integer":
      return shape("number");
    case "string":
      // the id of a chat file: nobody types it, the card shows the name of the file
      if (schema.format === "attachment") return null;
      if (schema.format === "date") return shape("date");
      if (schema.format === "time") return shape("time");
      if (schema.format === "local-date-time") return shape("datetime");
      return shape((schema.maxLength ?? 0) > LONG_TEXT ? "textarea" : "text");
    case "array": {
      const items = Described.safeParse(schema.items);
      return items.success && items.data.type === "string" ? shape("tags") : null;
    }
    default:
      return null;
  }
}

const valueFor = (kind: FieldKind, raw: unknown): FieldValue | undefined => {
  const parsed = FieldValueSchema.safeParse(raw);
  if (!parsed.success) return undefined;
  const value = parsed.data;
  switch (kind) {
    case "boolean":
      return typeof value === "boolean" ? value : undefined;
    case "number":
      return typeof value === "number" ? value : undefined;
    case "tags":
      return Array.isArray(value) ? value : undefined;
    case "text":
    case "textarea":
    case "select":
    case "date":
    case "time":
    case "datetime":
      return typeof value === "string" ? value : undefined;
    default:
      return kind satisfies never;
  }
};

/** the properties that hold the id of a chat file a module kept (`format: "attachment"`) */
export function attachmentPropertiesOf(jsonSchema: unknown): string[] {
  const parsed = ObjectSchema.safeParse(jsonSchema);
  if (!parsed.success) return [];
  return Object.entries(parsed.data.properties).flatMap(([name, property]) => {
    const described = Described.safeParse(property).data;
    const options = described?.anyOf ?? [property];
    return options.some((option) => Described.safeParse(option).data?.format === "attachment")
      ? [name]
      : [];
  });
}

/** a property no input can edit gets no field and keeps its value */
export function fieldsOfSchema(
  jsonSchema: unknown,
  values: Readonly<Record<string, unknown>>,
  label: (name: string, title: string | undefined) => string,
): FormField[] {
  const parsed = ObjectSchema.safeParse(jsonSchema);
  if (!parsed.success) return [];
  const required = new Set(parsed.data.required);
  return Object.entries(parsed.data.properties).flatMap(([name, property]) => {
    const found = shapeOf(property);
    if (!found) return [];
    const title = Described.safeParse(property).data?.title;
    const value = valueFor(found.kind, values[name]);
    return [
      {
        name,
        label: label(name, title),
        kind: found.kind,
        ...(value !== undefined && { value }),
        ...(required.has(name) && { required: true }),
        ...(found.nullable && { nullable: true }),
        ...(found.options && {
          options: found.options.map((option) => ({ value: option, label: option })),
        }),
      },
    ];
  });
}

const isEmpty = (value: FieldValue): boolean =>
  value === "" || (Array.isArray(value) && value.length === 0);

/** `base` with what the form holds: an emptied field is dropped, or `null` when the schema takes it */
export function applyFields(
  base: Readonly<Record<string, unknown>>,
  fields: readonly FormField[],
  values: Readonly<Record<string, FieldValue | undefined>>,
): Record<string, unknown> {
  const result: Record<string, unknown> = { ...base };
  for (const field of fields) {
    const value = values[field.name];
    if (value !== undefined && !isEmpty(value)) result[field.name] = value;
    else if (field.nullable) result[field.name] = null;
    else delete result[field.name];
  }
  return result;
}

/** What a person reads of a value: the cards of drafts and the text rendering of a form */
export function fieldText(value: unknown): string {
  if (value === undefined || value === null) return "";
  if (Array.isArray(value)) return value.map(fieldText).join(", ");
  if (typeof value === "boolean") return value ? "✓" : "—";
  return typeof value === "object" ? JSON.stringify(value) : String(value);
}
