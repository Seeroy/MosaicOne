import {
  defineConfig,
  type ExpressionTransformer,
  type TypeTransformer,
} from "@hey-api/openapi-ts";

// only date-time becomes Date; a calendar day stays "YYYY-MM-DD", a Date would shift it by time zone
const isDateTime = (schema: { type?: unknown; format?: unknown }) =>
  schema.type === "string" && schema.format === "date-time";

const dateTimeType: TypeTransformer = ({ $, schema }) =>
  isDateTime(schema) ? $.type("Date") : undefined;

const dateTimeValue: ExpressionTransformer = ({ $, dataExpression, schema }) => {
  if (!isDateTime(schema) || !dataExpression) return undefined;
  if (typeof dataExpression === "string") return [$.return($.new("Date").arg(dataExpression))];
  return [$(dataExpression).assign($.new("Date").arg(dataExpression))];
};

export default defineConfig({
  // written by `bun run codegen`, never edit by hand
  input: "./openapi.json",
  // generated code predates exactOptionalPropertyTypes; consumers type-check imported sources under their own flags
  output: { path: "./src/generated", header: ["// @ts-nocheck"] },
  plugins: [
    "@hey-api/client-ky",
    "@hey-api/typescript",
    "zod",
    // the built-in dates option also turns `format: date` into Date, so date-time is handled here
    {
      name: "@hey-api/transformers",
      dates: false,
      transformers: [dateTimeValue],
      typeTransformers: [dateTimeType],
    },
    // dates must go through @hey-api/transformers; "true" picks zod, which leaves them as strings
    { name: "@hey-api/sdk", transformer: "@hey-api/transformers", validator: false },
    "@tanstack/react-query",
  ],
});
