import { describe, expect, test } from "bun:test";
import { hostCrashReporter } from "./host-crash.ts";

describe("hostCrashReporter", () => {
  test("tells the owner once per window, however often the host dies", async () => {
    const titles: string[] = [];
    let clock = 0;
    const report = hostCrashReporter(
      {
        owners: async () => [{ id: "u1", language: "en" }],
        notify: async (_userId, title) => {
          titles.push(title);
        },
      },
      () => clock,
    );
    report({ slug: "acme", exitCode: 1 });
    report({ slug: "acme", exitCode: 1 });
    clock = 11 * 60 * 1000;
    report({ slug: "acme", exitCode: null });
    await Bun.sleep(20);
    expect(titles).toEqual(['The module "acme" crashed', 'The module "acme" crashed']);
  });
});
