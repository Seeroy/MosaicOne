import { describe, expect, test } from "bun:test";
import { refusedFields } from "./field-errors.ts";

const rules = {
  slug: { codes: ["WEB_SOURCE_NAME_TAKEN"] },
  url: { codes: ["WEB_SOURCE_URL_REJECTED"] },
  days: { paths: ["rrule", "days"] },
} as const;

const invalid = (...paths: string[]) => ({
  code: "VALIDATION_FAILED",
  errors: paths.map((path) => ({ path, message: "English words of the api" })),
});

describe("refusedFields", () => {
  test("a path of the api marks its field and leaves nothing for a notice", () => {
    expect(refusedFields(invalid("slug", "rrule"), rules)).toEqual({
      fields: { slug: "path", days: "path" },
      claimed: true,
    });
  });

  test("a nested path belongs to its field", () => {
    expect(refusedFields(invalid("days.0"), rules).fields).toEqual({ days: "path" });
  });

  test("a path no field owns keeps the notice", () => {
    expect(refusedFields(invalid("slug", "owner"), rules)).toEqual({
      fields: { slug: "path" },
      claimed: false,
    });
    // a field whose name only starts the same way is not the owner
    expect(refusedFields(invalid("slugger"), rules).fields).toEqual({});
  });

  test("a code about one field marks it", () => {
    expect(refusedFields({ code: "WEB_SOURCE_URL_REJECTED" }, rules)).toEqual({
      fields: { url: "code" },
      claimed: true,
    });
  });

  test("any other failure stays whole", () => {
    expect(refusedFields({ code: "NETWORK" }, rules)).toEqual({ fields: {}, claimed: false });
    expect(refusedFields(null, rules)).toEqual({ fields: {}, claimed: false });
  });
});
