import { describe, expect, test } from "bun:test";
import { signInitData, verifyInitData } from "./init-data.ts";

const TOKEN = "123456:test-token";
const DAY = 24 * 60 * 60 * 1000;
const now = Date.UTC(2026, 11, 2, 12, 0, 0);
const authDate = String(Math.floor(now / 1000) - 60);
const user = JSON.stringify({ id: 424242, first_name: "Alex" });

const sign = (extra: Record<string, string> = {}): string =>
  signInitData({ auth_date: authDate, query_id: "AAH", user, ...extra }, TOKEN);

describe("verifyInitData", () => {
  test("accepts a valid signature", () => {
    const result = verifyInitData(sign(), TOKEN, DAY, now);
    expect(result).toMatchObject({ ok: true, user: { id: 424242 } });
  });

  test("rejects a signature made with another token", () => {
    expect(verifyInitData(sign(), "999:other", DAY, now)).toEqual({
      ok: false,
      reason: "signature",
    });
  });

  test("rejects a tampered field", () => {
    const tampered = sign().replace("Alex", "Eve");
    expect(verifyInitData(tampered, TOKEN, DAY, now)).toEqual({ ok: false, reason: "signature" });
  });

  test("rejects old data", () => {
    expect(verifyInitData(sign(), TOKEN, 30_000, now)).toEqual({ ok: false, reason: "expired" });
  });

  test("rejects a date from the future", () => {
    const future = signInitData({ auth_date: String(Math.floor(now / 1000) + 3600), user }, TOKEN);
    expect(verifyInitData(future, TOKEN, DAY, now)).toEqual({ ok: false, reason: "expired" });
  });

  test("rejects a repeated key and a missing hash", () => {
    expect(verifyInitData(`${sign()}&user=x`, TOKEN, DAY, now)).toEqual({
      ok: false,
      reason: "malformed",
    });
    expect(verifyInitData("auth_date=1", TOKEN, DAY, now)).toEqual({
      ok: false,
      reason: "malformed",
    });
    expect(verifyInitData("", TOKEN, DAY, now)).toEqual({ ok: false, reason: "malformed" });
  });

  test("rejects a bot as the user", () => {
    const bot = signInitData(
      { auth_date: authDate, user: JSON.stringify({ id: 1, first_name: "B", is_bot: true }) },
      TOKEN,
    );
    expect(verifyInitData(bot, TOKEN, DAY, now)).toEqual({ ok: false, reason: "malformed" });
  });
});
