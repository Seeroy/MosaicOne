import { z } from "zod";
import contract from "../../../../packages/api-client/openapi.json" with { type: "json" };

// the routes as the contract describes them, with a request each of them accepts

const Schema: z.ZodType<JsonSchema> = z.lazy(() =>
  z.looseObject({
    $ref: z.string().optional(),
    type: z.union([z.string(), z.array(z.string())]).optional(),
    format: z.string().optional(),
    enum: z.array(z.unknown()).optional(),
    const: z.unknown().optional(),
    anyOf: z.array(Schema).optional(),
    oneOf: z.array(Schema).optional(),
    allOf: z.array(Schema).optional(),
    properties: z.record(z.string(), Schema).optional(),
    required: z.array(z.string()).optional(),
    items: Schema.optional(),
    minItems: z.number().optional(),
    minimum: z.number().optional(),
    exclusiveMinimum: z.number().optional(),
    minLength: z.number().optional(),
  }),
);

interface JsonSchema {
  $ref?: string | undefined;
  type?: string | string[] | undefined;
  format?: string | undefined;
  enum?: unknown[] | undefined;
  const?: unknown;
  anyOf?: JsonSchema[] | undefined;
  oneOf?: JsonSchema[] | undefined;
  allOf?: JsonSchema[] | undefined;
  properties?: Record<string, JsonSchema> | undefined;
  required?: string[] | undefined;
  items?: JsonSchema | undefined;
  minItems?: number | undefined;
  minimum?: number | undefined;
  exclusiveMinimum?: number | undefined;
  minLength?: number | undefined;
}

const Content = z.looseObject({
  content: z.record(z.string(), z.looseObject({ schema: Schema.optional() })).optional(),
});

const Parameter = z.looseObject({
  name: z.string(),
  in: z.string(),
  required: z.boolean().optional(),
  schema: Schema.optional(),
});

const OperationSchema = z.looseObject({
  operationId: z.string(),
  parameters: z.array(Parameter).optional(),
  requestBody: Content.optional(),
});

const Document = z.looseObject({
  paths: z.record(z.string(), z.record(z.string(), z.unknown())),
  components: z.looseObject({ schemas: z.record(z.string(), Schema) }),
});

const document = Document.parse(contract);
const METHODS = new Set(["get", "post", "put", "patch", "delete"]);

const STRINGS: Record<string, string> = {
  uuid: "018f0000-0000-7000-8000-0000000000aa",
  "date-time": "2030-01-02T10:00:00.000Z",
  date: "2030-01-02",
  uri: "https://acme.test/",
  email: "alex@acme.test",
};

/** the smallest value that fits: what a refusal must not be about */
export function sample(schema: JsonSchema): unknown {
  if (schema.$ref) {
    const found = document.components.schemas[schema.$ref.split("/").at(-1) ?? ""];
    return found ? sample(found) : {};
  }
  if (schema.const !== undefined) return schema.const;
  if (schema.enum) return schema.enum[0];
  const choice = (schema.anyOf ?? schema.oneOf)?.[0];
  if (choice) return sample(choice);
  if (schema.allOf) return Object.assign({}, ...schema.allOf.map(sample));
  const type = Array.isArray(schema.type) ? schema.type[0] : schema.type;
  switch (type) {
    case "string":
      return STRINGS[schema.format ?? ""] ?? "x".repeat(Math.max(1, schema.minLength ?? 1));
    case "integer":
    case "number":
      return schema.minimum ?? (schema.exclusiveMinimum ?? 0) + 1;
    case "boolean":
      return true;
    case "array":
      return Array.from({ length: schema.minItems ?? 0 }, () => sample(schema.items ?? {}));
    case "null":
      return null;
    default:
      return Object.fromEntries(
        (schema.required ?? []).map((key) => [key, sample(schema.properties?.[key] ?? {})]),
      );
  }
}

export interface Operation {
  id: string;
  method: string;
  path: string;
  /** the required query parameters */
  query: Record<string, string>;
  body: JsonSchema | undefined;
}

export function operations(): Operation[] {
  return Object.entries(document.paths).flatMap(([path, item]) =>
    Object.entries(item)
      .filter(([method]) => METHODS.has(method))
      .map(([method, raw]) => {
        const operation = OperationSchema.parse(raw);
        const asked = (operation.parameters ?? []).filter((p) => p.in === "query" && p.required);
        return {
          id: operation.operationId,
          method: method.toUpperCase(),
          path,
          query: Object.fromEntries(asked.map((p) => [p.name, String(sample(p.schema ?? {}))])),
          body: operation.requestBody?.content?.["application/json"]?.schema,
        };
      }),
  );
}
