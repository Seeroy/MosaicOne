import { describe, expect, test } from "bun:test";
import { z } from "zod";
import { SchemaComponents } from "./schema-components.ts";

const Status = z.enum(["queued", "done"]).meta({ id: "TestStatus" });
const Job = z
  .object({
    id: z.uuid(),
    status: Status,
    attempts: z.number().int().default(0),
    createdAt: z.date(),
  })
  .meta({ id: "TestJob" });

describe("SchemaComponents", () => {
  test("named schemas become components referenced by $ref", () => {
    const components = new SchemaComponents();
    expect(components.convert(Job, "output")).toEqual({ $ref: "#/components/schemas/TestJob" });
    const schemas = components.schemas();
    expect(Object.keys(schemas)).toEqual(["TestJob", "TestStatus"]);
    expect(schemas["TestJob"]?.["properties"]).toMatchObject({
      status: { $ref: "#/components/schemas/TestStatus" },
      createdAt: { type: "string", format: "date-time" },
      id: { type: "string", format: "uuid" },
    });
    expect(JSON.stringify(schemas)).not.toContain("pattern");
  });

  test("a request form that differs from the response form is published as <id>Input", () => {
    const components = new SchemaComponents();
    components.convert(Job, "output");
    expect(components.convert(Job, "input")).toEqual({ $ref: "#/components/schemas/TestJobInput" });
    const schemas = components.schemas();
    expect(schemas["TestJob"]?.["required"]).toContain("attempts");
    expect(schemas["TestJobInput"]?.["required"]).not.toContain("attempts");
    // the enum is the same in both forms, so it stays one component
    expect(schemas["TestJobInput"]?.["properties"]).toMatchObject({
      status: { $ref: "#/components/schemas/TestStatus" },
    });
    expect(schemas["TestStatusInput"]).toBeUndefined();
  });

  test("a parent whose child differs between forms gets an Input variant too", () => {
    const Child = z.object({ size: z.number().default(1) }).meta({ id: "TestChild" });
    const Parent = z.object({ child: Child }).meta({ id: "TestParent" });
    const components = new SchemaComponents();
    components.convert(Parent, "output");
    expect(components.convert(Parent, "input")).toEqual({
      $ref: "#/components/schemas/TestParentInput",
    });
    expect(components.schemas()["TestParentInput"]?.["properties"]).toEqual({
      child: { $ref: "#/components/schemas/TestChildInput" },
    });
  });

  test("unnamed schemas stay inline", () => {
    const components = new SchemaComponents();
    expect(components.convert(z.object({ limit: z.number().int() }), "input")).toMatchObject({
      type: "object",
      properties: { limit: { type: "integer" } },
    });
    expect(components.schemas()).toEqual({});
  });

  test("bigint is rejected instead of silently becoming an empty schema", () => {
    const Money = z.object({ amountMinor: z.bigint() }).meta({ id: "TestMoney" });
    expect(() => new SchemaComponents().convert(Money, "output")).toThrow(/bigint/);
  });

  test("two different schemas cannot share one id", () => {
    const components = new SchemaComponents();
    components.convert(z.object({ a: z.string() }).meta({ id: "TestDuplicate" }), "output");
    expect(() =>
      components.convert(z.object({ b: z.string() }).meta({ id: "TestDuplicate" }), "output"),
    ).toThrow(/TestDuplicate/);
  });

  test("response schemas must be converted before request schemas", () => {
    const components = new SchemaComponents();
    components.convert(Job, "input");
    expect(() => components.convert(Job, "output")).toThrow(/before request/);
  });
});
