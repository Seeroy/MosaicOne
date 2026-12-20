import type { IntakeInfo } from "@mosaic/agent/asks";
import { applyFields, type FieldValue, fieldsOfSchema, type FormField } from "@mosaic/renderer";
import { z } from "zod";

const Shape = z.looseObject({
  properties: z.record(z.string(), z.looseObject({})).default({}),
  required: z.array(z.string()).default([]),
});

/** The inputs a tool cannot run without; the schema of a tool lists the ones with a default too */
export function requiredInputs(inputSchema: unknown): string[] {
  const { properties, required } = Shape.parse(inputSchema);
  return required.filter((name) => !("default" in (properties[name] ?? {})));
}

/** The fields of an intake as its form shows them, in the order the module named */
export function intakeFields(
  target: IntakeInfo,
  values: Readonly<Record<string, unknown>>,
  dictionary: Readonly<Record<string, string>>,
): FormField[] {
  const required = new Set(requiredInputs(target.tool.inputSchema));
  const all = fieldsOfSchema(
    target.tool.inputSchema,
    values,
    (name, title) => dictionary[`asks.${name}`] ?? title ?? name,
  );
  return target.intake.fields.flatMap((name) => {
    const field = all.find((candidate) => candidate.name === name);
    if (!field) return [];
    const { required: _listed, ...rest } = field;
    return [{ ...rest, ...(required.has(name) && { required: true }) }];
  });
}

const Input = z.record(z.string(), z.json());

/** The input of the tool: what the question carries with the answered fields over it */
export function filledInput(
  target: IntakeInfo,
  base: Readonly<Record<string, unknown>>,
  values: Readonly<Record<string, FieldValue>>,
): z.output<typeof Input> {
  const answered = intakeFields(target, base, {}).filter((field) => field.name in values);
  return Input.parse(applyFields(base, answered, values));
}
