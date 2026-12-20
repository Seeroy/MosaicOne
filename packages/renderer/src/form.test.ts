import { describe, expect, test } from "bun:test";
import { z } from "zod";
import { applyFields, fieldsOfSchema, fieldText } from "./form.ts";
import { UiNodeSchema } from "./schema.ts";
import { renderText } from "./text.ts";

const Fuel = z.object({
  station: z.string(),
  comment: z.string().max(1000).optional(),
  liters: z.number(),
  full: z.boolean().default(true),
  grade: z.enum(["95", "98"]),
  at: z.iso.date().nullable(),
  tags: z.array(z.string()).optional(),
  car: z.object({ id: z.string() }).optional(),
});

const schema = z.toJSONSchema(Fuel, { io: "input", unrepresentable: "any" });

describe("fieldsOfSchema", () => {
  test("each property gets the input of its type; what no input can edit gets none", () => {
    const fields = fieldsOfSchema(
      schema,
      { station: "Acme Oil", liters: "forty", car: { id: "c1" } },
      (name, title) => title ?? name,
    );
    expect(fields.map((field) => [field.name, field.kind])).toEqual([
      ["station", "text"],
      ["comment", "textarea"],
      ["liters", "number"],
      ["full", "boolean"],
      ["grade", "select"],
      ["at", "date"],
      ["tags", "tags"],
    ]);
    expect(fields[0]).toMatchObject({ value: "Acme Oil", required: true });
    // a value of the wrong type is not put into the input
    expect(fields[2]?.value).toBeUndefined();
    expect(fields[3]?.required).toBeUndefined();
    expect(fields[5]).toMatchObject({ nullable: true });
  });

  test("applying a form keeps what it cannot edit and drops or nulls what was emptied", () => {
    const base = { station: "Acme Oil", comment: "x", at: "2026-12-01", car: { id: "c1" } };
    const fields = fieldsOfSchema(schema, base, (name) => name);
    expect(applyFields(base, fields, { station: "Acme Gas", liters: 40, tags: [] })).toEqual({
      station: "Acme Gas",
      liters: 40,
      at: null,
      car: { id: "c1" },
    });
  });

  test("values read as text", () => {
    expect(fieldText(["a", "b"])).toBe("a, b");
    expect(fieldText(false)).toBe("—");
    expect(fieldText(null)).toBe("");
  });
});

test("a wall-clock moment gets a date and time control, also when it is described anew", () => {
  const At = z.string().meta({ format: "local-date-time" });
  const [field] = fieldsOfSchema(
    z.toJSONSchema(z.object({ at: At.describe("When") }), { io: "input" }),
    { at: "2030-05-03T10:00" },
    (name) => name,
  );
  expect(field).toMatchObject({ kind: "datetime", value: "2030-05-03T10:00" });
});

test("a form and the screen nodes degrade to text", () => {
  const node = UiNodeSchema.parse({
    type: "page",
    title: "Acme",
    children: [
      {
        type: "form",
        fields: [{ name: "liters", label: "Liters", kind: "number", value: 40 }],
        submit: { label: "Save", action: { tool: "car.refuel", input: {} } },
      },
      { type: "timeline", items: [{ start: "10:00", end: "11:00", title: "Call" }] },
    ],
  });
  expect(renderText(node)).toContain("Liters: 40");
  expect(renderText(node)).toContain("• 10:00-11:00 Call");
});
