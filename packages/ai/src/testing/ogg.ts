/** A skeleton of an Ogg Opus recording for tests: the headers a reader walks, no sound in it */

const PRE_SKIP = 312;

function page(body: Uint8Array, position: bigint): Uint8Array {
  const lacing = [...Array<number>(Math.floor(body.length / 255)).fill(255), body.length % 255];
  const bytes = new Uint8Array(27 + lacing.length + body.length);
  bytes.set(new TextEncoder().encode("OggS"));
  new DataView(bytes.buffer).setBigInt64(6, position, true);
  bytes[26] = lacing.length;
  bytes.set(lacing, 27);
  bytes.set(body, 27 + lacing.length);
  return bytes;
}

export function oggOpus(options: {
  seconds: number;
  channels?: number;
  bytes?: number;
}): Uint8Array {
  const head = new Uint8Array(19);
  head.set(new TextEncoder().encode("OpusHead"));
  head[8] = 1;
  head[9] = options.channels ?? 1;
  new DataView(head.buffer).setUint16(10, PRE_SKIP, true);
  const first = page(head, 0n);
  const sound = page(
    new Uint8Array(options.bytes ?? 32),
    BigInt(Math.round(options.seconds * 48_000) + PRE_SKIP),
  );
  const whole = new Uint8Array(first.length + sound.length);
  whole.set(first);
  whole.set(sound, first.length);
  return whole;
}
