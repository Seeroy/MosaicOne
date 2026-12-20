import { describe, expect, test } from "bun:test";
import { RequestContext, runAsSystem, runAsUser } from "./request-context.ts";

describe("RequestContext", () => {
  test("has no user outside a context", () => {
    expect(() => RequestContext.userId()).toThrow(/No user/);
  });

  test("runAsUser carries the user to nested async code", async () => {
    const seen = await runAsUser("user-1", { type: "system" }, async () => {
      await Promise.resolve();
      return RequestContext.userId();
    });
    expect(seen).toBe("user-1");
  });

  test("runAsSystem marks the context as crossing users", async () => {
    const system = await runAsSystem(() => RequestContext.current()?.system);
    expect(system).toBe(true);
  });
});
