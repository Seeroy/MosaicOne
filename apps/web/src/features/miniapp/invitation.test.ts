import { describe, expect, test } from "bun:test";
import { isInvited } from "./invitation.ts";

describe("isInvited", () => {
  test("sees the invitation the Mini App was opened with", () => {
    expect(isInvited("user=%7B%7D&start_param=join_abc&hash=x")).toBe(true);
  });

  test("ignores any other start parameter and none at all", () => {
    expect(isInvited("start_param=login_abc")).toBe(false);
    expect(isInvited("user=%7B%7D&hash=x")).toBe(false);
  });
});
