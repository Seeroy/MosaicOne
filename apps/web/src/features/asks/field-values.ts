import type { FieldValue, FormField } from "@mosaic/renderer";
import type { FieldValues } from "@mosaic/ui/components/schema-form";

/** An emptied field is sent empty, so the api clears it */
export const sentValues = (
  fields: readonly FormField[],
  values: FieldValues,
): Record<string, FieldValue> =>
  Object.fromEntries(fields.map((field) => [field.name, values[field.name] ?? ""]));
