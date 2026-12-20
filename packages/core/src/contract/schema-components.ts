import { z } from "zod";

type Io = "input" | "output";
type JsonSchema = Record<string, unknown>;

const DEFS_PREFIX = "#/$defs/";
const COMPONENTS_PREFIX = "#/components/schemas/";

// no JSON form, model money and ids explicitly
const UNREPRESENTABLE = new Set([
  "bigint",
  "symbol",
  "undefined",
  "void",
  "map",
  "set",
  "function",
  "promise",
  "custom",
  "nan",
]);

const override = (context: { zodSchema: z.core.$ZodType; jsonSchema: JsonSchema }): void => {
  const type = context.zodSchema._zod.def.type;
  if (type === "date") {
    // Prisma Date leaves the server as an ISO string
    context.jsonSchema["type"] = "string";
    context.jsonSchema["format"] = "date-time";
    return;
  }
  if (UNREPRESENTABLE.has(type)) {
    throw new Error(`Zod type "${type}" cannot be part of the API contract`);
  }
  // clients validate by format, the zod regex is noise
  if (typeof context.jsonSchema["format"] === "string") delete context.jsonSchema["pattern"];
};

const stableStringify = (value: unknown): string =>
  JSON.stringify(value, (_key, nested: unknown) =>
    nested && typeof nested === "object" && !Array.isArray(nested)
      ? Object.fromEntries(Object.entries(nested).toSorted(([a], [b]) => a.localeCompare(b)))
      : nested,
  );

const collectRefs = (value: unknown, into = new Set<string>()): Set<string> => {
  if (Array.isArray(value)) {
    for (const item of value) collectRefs(item, into);
  } else if (value && typeof value === "object") {
    for (const [key, nested] of Object.entries(value)) {
      if (key === "$ref" && typeof nested === "string" && nested.startsWith(DEFS_PREFIX)) {
        into.add(nested.slice(DEFS_PREFIX.length));
      } else {
        collectRefs(nested, into);
      }
    }
  }
  return into;
};

const rewriteRefs = (value: unknown, names: ReadonlyMap<string, string>): unknown => {
  if (Array.isArray(value)) return value.map((item) => rewriteRefs(item, names));
  if (!value || typeof value !== "object") return value;
  return Object.fromEntries(
    Object.entries(value).map(([key, nested]) => {
      if (key === "$ref" && typeof nested === "string" && nested.startsWith(DEFS_PREFIX)) {
        const name = names.get(nested.slice(DEFS_PREFIX.length));
        if (!name) throw new Error(`Unresolved schema reference ${nested}`);
        return [key, `${COMPONENTS_PREFIX}${name}`];
      }
      return [key, rewriteRefs(nested, names)];
    }),
  );
};

/** Named schemas become components; a request form that differs from the response form gets `<id>Input` */
export class SchemaComponents {
  private readonly components: Record<string, JsonSchema> = {};
  private readonly rawOutputs = new Map<string, string>();
  private readonly rawOutputRefs = new Map<string, Set<string>>();
  private readonly rawInputs = new Map<string, string>();
  private convertedInputs = false;

  /** $ref for named schemas, inline schema otherwise */
  convert(schema: z.ZodType, io: Io): JsonSchema {
    if (io === "output" && this.convertedInputs) {
      throw new Error("Convert all response schemas before request schemas");
    }
    if (io === "input") this.convertedInputs = true;

    const result = z.toJSONSchema(schema, {
      io,
      target: "draft-2020-12",
      unrepresentable: "any",
      cycles: "ref",
      reused: "inline",
      override,
    }) as JsonSchema;
    const defs = (result["$defs"] ?? {}) as Record<string, JsonSchema>;
    delete result["$defs"];
    delete result["$schema"];

    const names = io === "output" ? this.registerOutputs(defs) : this.registerInputs(defs);
    return rewriteRefs(result, names) as JsonSchema;
  }

  schemas(): Record<string, JsonSchema> {
    return Object.fromEntries(
      Object.entries(this.components).toSorted(([a], [b]) => a.localeCompare(b)),
    );
  }

  private registerOutputs(defs: Record<string, JsonSchema>): Map<string, string> {
    const names = new Map(Object.keys(defs).map((id) => [id, id]));
    for (const [id, json] of Object.entries(defs)) {
      const raw = stableStringify(json);
      const known = this.rawOutputs.get(id);
      if (known !== undefined && known !== raw) {
        throw new Error(`Two different schemas use the id "${id}"`);
      }
      this.rawOutputs.set(id, raw);
      this.rawOutputRefs.set(id, collectRefs(json));
      this.components[id] = rewriteRefs(json, names) as JsonSchema;
    }
    return names;
  }

  private registerInputs(defs: Record<string, JsonSchema>): Map<string, string> {
    const raws = new Map(Object.entries(defs).map(([id, json]) => [id, stableStringify(json)]));
    const sameAsOutput = new Map<string, boolean>();
    const isSame = (id: string): boolean => {
      const memo = sameAsOutput.get(id);
      if (memo !== undefined) return memo;
      // optimistic during recursion so self references terminate
      sameAsOutput.set(id, true);
      const same =
        raws.get(id) === this.rawOutputs.get(id) &&
        [...(this.rawOutputRefs.get(id) ?? [])].every(isSame);
      sameAsOutput.set(id, same);
      return same;
    };

    const names = new Map(
      Object.keys(defs).map((id) => [
        id,
        !this.rawOutputs.has(id) || isSame(id) ? id : `${id}Input`,
      ]),
    );
    for (const [id, json] of Object.entries(defs)) {
      const name = names.get(id) ?? id;
      const raw = raws.get(id) ?? "";
      if (name === id && this.rawOutputs.has(id)) continue;
      const known = this.rawInputs.get(name);
      if (known !== undefined && known !== raw) {
        throw new Error(`Two different schemas use the id "${id}"`);
      }
      this.rawInputs.set(name, raw);
      this.components[name] = rewriteRefs(json, names) as JsonSchema;
    }
    return names;
  }
}
