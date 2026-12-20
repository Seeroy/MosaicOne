import { afterEach, expect, test } from "bun:test";
import { downloadByPath } from "./files.ts";

const realFetch = globalThis.fetch;
afterEach(() => {
  globalThis.fetch = realFetch;
});

test("a network error of a file download does not carry the bot token", async () => {
  const token = "123456789:AAH-secret_token_value_0123456789abcdef";
  globalThis.fetch = Object.assign(
    async (input: string | URL | Request): Promise<Response> => {
      throw new TypeError(`Unable to connect to ${String(input)}`);
    },
    { preconnect: realFetch.preconnect },
  );
  const error = await downloadByPath({ token })("photos/a.jpg").catch((caught: unknown) => caught);
  expect(error).toBeInstanceOf(Error);
  const text = error instanceof Error ? `${error.message}${error.stack ?? ""}` : "";
  expect(text).toContain("file download failed");
  expect(text).not.toContain(token);
});
