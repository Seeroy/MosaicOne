import { describe, expect, test } from "bun:test";
import { drain, limited, type OutputRecord, recordsOf } from "./host-output.ts";

describe("the output of a module host", () => {
  test("a stack trace is one record, a JSON line keeps its level and fields", () => {
    expect(
      recordsOf(
        [
          "TypeError: boom",
          "    at run (index.js:1)",
          '{"level":"error","message":"sync failed","moduleId":"other","count":2}',
          "",
        ],
        "warn",
      ),
    ).toEqual([
      { level: "warn", message: "TypeError: boom", fields: { stack: "    at run (index.js:1)" } },
      { level: "error", message: "sync failed", fields: { count: 2 } },
    ]);
  });

  test("a line split between chunks is read whole, and the last one without an end is kept", async () => {
    const encoder = new TextEncoder();
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        for (const part of ["hal", "f a line\nsecond", " half"])
          controller.enqueue(encoder.encode(part));
        controller.close();
      },
    });
    const seen: OutputRecord[] = [];
    await drain(stream.getReader(), "info", (record) => seen.push(record));
    expect(seen.map((record) => record.message)).toEqual(["half a line", "second half"]);
  });

  test("a flood is cut to a note, and the next minute starts again", () => {
    let time = 0;
    const seen: string[] = [];
    const write = limited(
      (record) => seen.push(record.message),
      () => time,
    );
    for (let index = 0; index < 200; index += 1) write({ level: "info", message: "x", fields: {} });
    expect(seen).toHaveLength(121);
    expect(seen.at(-1)).toContain("dropped");
    time = 60_000;
    write({ level: "info", message: "again", fields: {} });
    expect(seen.at(-1)).toBe("again");
  });
});
