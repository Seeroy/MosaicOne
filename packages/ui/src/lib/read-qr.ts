// the longest side of the whole picture at each try, a code reads best at a few pixels per module
const SIDES = [1100, 1800, 700] as const;
// a code is often a small corner of a long receipt, so overlapping parts are tried at full size
const PARTS = [
  [0, 0],
  [0.4, 0],
  [0, 0.4],
  [0.4, 0.4],
  [0.2, 0.2],
] as const;
const PART = 0.6;

/** The text of a QR code in raw RGBA pixels, null when there is none */
export async function decodeQr(
  pixels: Uint8ClampedArray,
  width: number,
  height: number,
): Promise<string | null> {
  // the decoder is heavy and rarely needed, so it is not part of the first load
  const { default: jsQR } = await import("jsqr");
  return jsQR(pixels, width, height, { inversionAttempts: "attemptBoth" })?.data || null;
}

interface Region {
  x: number;
  y: number;
  width: number;
  height: number;
}

async function readRegion(
  bitmap: ImageBitmap,
  region: Region,
  side: number,
): Promise<string | null> {
  const scale = Math.min(1, side / Math.max(region.width, region.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(region.width * scale));
  canvas.height = Math.max(1, Math.round(region.height * scale));
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context) return null;
  context.drawImage(
    bitmap,
    region.x,
    region.y,
    region.width,
    region.height,
    0,
    0,
    canvas.width,
    canvas.height,
  );
  const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
  return decodeQr(data, canvas.width, canvas.height);
}

/** Reads a QR code from a picture in the browser itself, the picture goes nowhere; rejects what is not a picture */
export async function readQrCode(picture: Blob): Promise<string | null> {
  const bitmap = await createImageBitmap(picture);
  try {
    const { width, height } = bitmap;
    const whole = { x: 0, y: 0, width, height };
    for (const side of SIDES) {
      const found = await readRegion(bitmap, whole, side);
      if (found) return found;
    }
    for (const [left, top] of PARTS) {
      const part = { x: width * left, y: height * top, width: width * PART, height: height * PART };
      const found = await readRegion(bitmap, part, SIDES[1]);
      if (found) return found;
    }
    return null;
  } finally {
    bitmap.close();
  }
}
