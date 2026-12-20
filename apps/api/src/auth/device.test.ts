import { describe, expect, test } from "bun:test";
import { deviceSignature } from "./device.ts";

const chrome = (version: string, os: string): string =>
  `Mozilla/5.0 (${os}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${version} Safari/537.36`;

describe("device signature", () => {
  test("a browser update is the same device", () => {
    expect(deviceSignature(chrome("140.0.0.0", "Macintosh; Intel Mac OS X 10_15_7"))).toBe(
      deviceSignature(chrome("141.0.1.2", "Macintosh; Intel Mac OS X 10_15_7")),
    );
  });

  test("another system or browser is another device", () => {
    expect(deviceSignature(chrome("140", "Windows NT 10.0"))).not.toBe(
      deviceSignature(chrome("140", "X11; Linux x86_64")),
    );
  });
});
