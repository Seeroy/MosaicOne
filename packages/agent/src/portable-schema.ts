import { isRecord } from "./is-record.ts";

// the checks of these formats are long expressions that say nothing the format does not
const SPELLED_OUT: ReadonlySet<unknown> = new Set([
  "uuid",
  "date",
  "date-time",
  "email",
  "attachment",
]);
const OURS: ReadonlySet<unknown> = new Set(["local-date-time", "attachment"]);

// Gemini rejects the whole request on const, oneOf and exclusive bounds, Zod still checks the arguments
function portable(schema: unknown): unknown {
  if (Array.isArray(schema)) return schema.map(portable);
  if (!isRecord(schema)) return schema;
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(schema)) {
    switch (key) {
      case "$schema":
        break;
      case "pattern":
        if (!SPELLED_OUT.has(schema["format"])) result[key] = value;
        break;
      case "format":
        // ours, for the forms of the hub: Gemini takes only the formats it knows
        if (!OURS.has(value)) result[key] = portable(value);
        break;
      case "const":
        result["enum"] = [value];
        break;
      case "oneOf":
        result["anyOf"] = portable(value);
        break;
      case "exclusiveMinimum":
        result["minimum"] = value;
        break;
      case "exclusiveMaximum":
        result["maximum"] = value;
        break;
      default:
        result[key] = portable(value);
    }
  }
  return result;
}

/** The parameters of a tool are always an object */
export function portableObjectSchema(schema: unknown): Record<string, unknown> {
  const result = portable(schema);
  if (!isRecord(result)) throw new Error("A tool parameter schema must be an object");
  return result;
}
