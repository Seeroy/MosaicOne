import { describe, expect, test } from "bun:test";
import { UserIdSchema } from "./branded-id.ts";

describe("UserIdSchema", () => {
  test("accepts a uuid", () => {
    const id = "01a227a9-c540-750d-9497-9565d6a3dca6";
    expect(String(UserIdSchema.parse(id))).toBe(id);
  });

  test("rejects a non-uuid", () => {
    expect(UserIdSchema.safeParse("alex@acme.test").success).toBe(false);
  });
});
