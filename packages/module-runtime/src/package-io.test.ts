import { describe, expect, test } from "bun:test";
import { zipSync } from "fflate";
import { readPackage } from "./package-io.ts";

const MB = 1024 * 1024;

/** a stored archive whose directory claims every entry is empty */
function understated(files: Record<string, Uint8Array>): Uint8Array {
  const archive = zipSync(files, { level: 0 });
  const view = new DataView(archive.buffer, archive.byteOffset, archive.byteLength);
  for (let at = 0; at + 4 <= archive.byteLength; at += 1) {
    if (view.getUint32(at, true) === 0x02014b50) view.setUint32(at + 24, 0, true);
  }
  return archive;
}

describe("folder entries of a package", () => {
  test("are left out of its files", () => {
    const manifest = new TextEncoder().encode(
      JSON.stringify({
        manifestVersion: 1,
        id: "acme.ping",
        slug: "ping",
        name: { ru: "Пинг", en: "Ping" },
        version: "0.1.0",
        description: { ru: "Пинг", en: "Ping" },
        author: { name: "Acme" },
        license: "MIT",
        tile: { color: "core", icon: "pulse" },
        engines: { mosaic: ">=0.0.0" },
        backend: { entry: "backend/index.js" },
      }),
    );
    const archive = zipSync({
      "mosaic-module.json": manifest,
      "backend/": new Uint8Array(),
      "backend/index.js": new Uint8Array(),
    });
    expect(Object.keys(readPackage(archive).files)).toEqual([
      "mosaic-module.json",
      "backend/index.js",
    ]);
  });
});

describe("the size limit of a package", () => {
  test("refuses a bomb by its declared sizes", () => {
    const bomb = zipSync({ "a.bin": new Uint8Array(40 * MB), "b.bin": new Uint8Array(40 * MB) });
    expect(bomb.byteLength).toBeLessThan(MB);
    expect(() => readPackage(bomb)).toThrow("unpacks past the limit");
  });

  test("counts a stored entry at its real size when it declares less", () => {
    const part = new Uint8Array(33 * MB);
    expect(() => readPackage(understated({ "a.bin": part, "b.bin": part }))).toThrow(
      "unpacks past the limit",
    );
  });

  test("refuses too many entries", () => {
    const files = Object.fromEntries(
      Array.from({ length: 5001 }, (_, n) => [`f${n}`, new Uint8Array()]),
    );
    expect(() => readPackage(zipSync(files))).toThrow("entries");
  });
});
