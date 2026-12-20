import { describe, expect, test } from "bun:test";
import { RunningTools } from "./activity.ts";

describe("RunningTools", () => {
  test("the newest running tool is shown, and nothing once all have finished", () => {
    const running = new RunningTools();
    running.start("a", "Search the web: Acme");
    running.start("b", "Read memory: about-me.md");
    expect(running.current()).toBe("Read memory: about-me.md");
    running.finish("b");
    expect(running.current()).toBe("Search the web: Acme");
    running.finish("a");
    expect(running.current()).toBeNull();
  });
});
