import { describe, expect, test } from "bun:test";
import { encode } from "uqr";
import { decodeQr } from "./read-qr.ts";

const SCALE = 6;

/** the code drawn black on white, as RGBA pixels */
function picture(text: string): { pixels: Uint8ClampedArray; side: number } {
  const { data } = encode(text, { border: 4 });
  const side = data.length * SCALE;
  const pixels = new Uint8ClampedArray(side * side * 4).fill(255);
  for (let y = 0; y < side; y += 1) {
    for (let x = 0; x < side; x += 1) {
      if (data[Math.floor(y / SCALE)]?.[Math.floor(x / SCALE)]) {
        pixels.fill(0, (y * side + x) * 4, (y * side + x) * 4 + 3);
      }
    }
  }
  return { pixels, side };
}

describe("decodeQr", () => {
  test("reads the text of a code", async () => {
    const text = "t=20261203T1415&s=1250.00&fn=0000000000000001&i=42&fp=1234567890&n=1";
    const { pixels, side } = picture(text);
    expect(await decodeQr(pixels, side, side)).toBe(text);
  });

  test("answers null for a picture without one", async () => {
    expect(await decodeQr(new Uint8ClampedArray(100 * 100 * 4).fill(255), 100, 100)).toBeNull();
  });
});
