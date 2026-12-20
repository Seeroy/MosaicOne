import { describe, expect, test } from "bun:test";
import { keyBytes, pushSupported } from "./browser-push.ts";

describe("the browser side of web push", () => {
  test("the key of the hub is decoded from base64url", () => {
    const bytes = Uint8Array.from([4, 251, 255, 0, 62, 63, 250]);
    expect(keyBytes(Buffer.from(bytes).toString("base64url"))).toEqual(bytes);
  });

  test("outside a browser there is nothing to subscribe", () => {
    expect(pushSupported()).toBe(false);
  });
});
