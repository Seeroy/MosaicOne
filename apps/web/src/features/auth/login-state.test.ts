import { describe, expect, test } from "bun:test";
import {
  formatRemaining,
  initialLoginState,
  type LoginState,
  loginReducer,
  readMiniAppInitData,
} from "./login-state.ts";

const challenge = {
  id: "i",
  code: "123456",
  secret: "s",
  expiresAt: 1,
  link: "https://t.me/acme_bot?start=login_x",
};
const waiting: LoginState = { kind: "waiting", ...challenge, opened: false };

describe("loginReducer", () => {
  test("walks idle → creating → waiting → confirmed", () => {
    let state = loginReducer(initialLoginState, { type: "start" });
    expect(state.kind).toBe("creating");
    state = loginReducer(state, { type: "created", challenge });
    expect(state).toEqual(waiting);
    state = loginReducer(state, { type: "opened" });
    expect(state).toEqual({ ...waiting, opened: true });
    expect(loginReducer(state, { type: "confirmed" }).kind).toBe("confirmed");
  });

  test("a failed attempt can be started again", () => {
    const failed = loginReducer(waiting, {
      type: "failed",
      problem: { code: "LOGIN_CHALLENGE_DENIED" },
    });
    expect(failed).toEqual({ kind: "failed", problem: { code: "LOGIN_CHALLENGE_DENIED" } });
    expect(loginReducer(failed, { type: "start" }).kind).toBe("creating");
  });

  test("a late failure cannot undo a confirmed sign-in", () => {
    const confirmed = loginReducer(waiting, { type: "confirmed" });
    expect(loginReducer(confirmed, { type: "failed", problem: { code: "NETWORK" } })).toBe(
      confirmed,
    );
    expect(loginReducer(confirmed, { type: "reset" })).toBe(confirmed);
  });

  test("actions that do not fit the state are ignored", () => {
    expect(loginReducer(initialLoginState, { type: "confirmed" })).toBe(initialLoginState);
    expect(loginReducer(waiting, { type: "start" })).toBe(waiting);
  });

  test("cancel returns to idle", () => {
    expect(loginReducer(waiting, { type: "reset" })).toEqual(initialLoginState);
  });
});

describe("formatRemaining", () => {
  test("formats minutes and padded seconds", () => {
    expect(formatRemaining(300_000)).toBe("5:00");
    expect(formatRemaining(61_001)).toBe("1:02");
    expect(formatRemaining(9_000)).toBe("0:09");
  });

  test("never goes below zero", () => {
    expect(formatRemaining(-5_000)).toBe("0:00");
  });
});

describe("readMiniAppInitData", () => {
  test("reads tgWebAppData from the hash", () => {
    const hash = `#tgWebAppData=${encodeURIComponent("user=%7B%7D&hash=abc")}&tgWebAppVersion=9`;
    expect(readMiniAppInitData(hash)).toBe("user=%7B%7D&hash=abc");
  });

  test("is null outside Telegram", () => {
    expect(readMiniAppInitData("")).toBeNull();
    expect(readMiniAppInitData("#other=1")).toBeNull();
  });
});
