import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";

// per Telegram docs: secret = HMAC(key "WebAppData", token), hash = HMAC(secret, sorted key=value lines)

const UserSchema = z.object({
  id: z.number().int().positive(),
  first_name: z.string(),
  last_name: z.string().optional(),
  username: z.string().optional(),
  photo_url: z.string().optional(),
  language_code: z.string().optional(),
  is_bot: z.boolean().optional(),
});

export type InitDataUser = z.output<typeof UserSchema>;

export type InitDataResult =
  /** `startParam` is what a `startapp` link carried */
  | { ok: true; user: InitDataUser; authDate: Date; startParam: string | null }
  | { ok: false; reason: "malformed" | "signature" | "expired" };

// real initData is a few hundred bytes
const MAX_LENGTH = 4096;
// signatures from the future are refused, a minute of clock drift is tolerated
const CLOCK_SKEW_MS = 60_000;

const secretFor = (botToken: string): Buffer =>
  createHmac("sha256", "WebAppData").update(botToken).digest();

const byKey = ([a]: [string, string], [b]: [string, string]): number =>
  a < b ? -1 : a > b ? 1 : 0;

const checkString = (fields: Array<[string, string]>): string =>
  fields
    .toSorted(byKey)
    .map(([key, value]) => `${key}=${value}`)
    .join("\n");

/** For tests and local tooling: builds a validly signed initData string */
export function signInitData(fields: Record<string, string>, botToken: string): string {
  const hash = createHmac("sha256", secretFor(botToken))
    .update(checkString(Object.entries(fields)))
    .digest("hex");
  return new URLSearchParams({ ...fields, hash }).toString();
}

export function verifyInitData(
  raw: string,
  botToken: string,
  maxAgeMs: number,
  now = Date.now(),
): InitDataResult {
  if (!raw || raw.length > MAX_LENGTH) return { ok: false, reason: "malformed" };
  const params = new URLSearchParams(raw);
  const hash = params.get("hash");
  if (!hash || !/^[0-9a-f]{64}$/.test(hash)) return { ok: false, reason: "malformed" };

  const fields = [...params.entries()].filter(([key]) => key !== "hash");
  // Telegram sends each field once, a repeated key is a forgery or garbage
  if (new Set(fields.map(([key]) => key)).size !== fields.length) {
    return { ok: false, reason: "malformed" };
  }
  const expected = createHmac("sha256", secretFor(botToken)).update(checkString(fields)).digest();
  if (!timingSafeEqual(expected, Buffer.from(hash, "hex")))
    return { ok: false, reason: "signature" };

  const authDate = Number(params.get("auth_date"));
  if (!Number.isInteger(authDate) || authDate <= 0) return { ok: false, reason: "malformed" };
  const age = now - authDate * 1000;
  if (age > maxAgeMs || age < -CLOCK_SKEW_MS) return { ok: false, reason: "expired" };

  const user = parseUser(params.get("user"));
  if (!user || user.is_bot) return { ok: false, reason: "malformed" };
  const startParam = params.get("start_param");
  return { ok: true, user, authDate: new Date(authDate * 1000), startParam };
}

function parseUser(raw: string | null): InitDataUser | null {
  try {
    const parsed = UserSchema.safeParse(JSON.parse(raw ?? ""));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
