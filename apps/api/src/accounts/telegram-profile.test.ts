import { describe, expect, test } from "bun:test";
import { MAX_AVATAR_BYTES, sniffAvatar } from "./avatar-image.ts";
import {
  fullName,
  profileChange,
  RefreshThrottle,
  SYNC_INTERVAL_MS,
  syncDue,
} from "./telegram-profile.ts";

const stored = {
  displayName: "Alex Acme",
  firstName: "Alex",
  lastName: "Acme",
  username: "alex_acme",
  nameEdited: false,
};
const sender = { telegramId: 1n, firstName: "Alexander", lastName: null, username: null };

describe("the name from Telegram", () => {
  test("joins first and last name and drops what is empty", () => {
    expect(fullName("Alex", "Acme")).toBe("Alex Acme");
    expect(fullName("Alex", null)).toBe("Alex");
    expect(fullName(" ", null)).toBeNull();
  });

  test("replaces the name, the handle and a missing last name", () => {
    expect(profileChange(stored, sender)).toEqual({
      firstName: "Alexander",
      lastName: null,
      username: null,
      displayName: "Alexander",
    });
  });

  test("leaves a name the person typed alone but still takes the handle", () => {
    const change = profileChange({ ...stored, nameEdited: true }, sender);
    expect("displayName" in change).toBe(false);
    expect(change.firstName).toBe("Alexander");
  });
});

describe("how often Telegram is asked", () => {
  const now = new Date("2026-12-06T10:00:00Z");

  test("an account never synced is due, one synced a minute ago is not", () => {
    expect(syncDue(null, now)).toBe(true);
    expect(syncDue(new Date(now.getTime() - 60_000), now)).toBe(false);
    expect(syncDue(new Date(now.getTime() - SYNC_INTERVAL_MS), now)).toBe(true);
  });

  test("the memory lets one look through a day and forgets on request", () => {
    const throttle = new RefreshThrottle();
    expect(throttle.due("1", 0)).toBe(true);
    expect(throttle.due("1", 1_000)).toBe(false);
    expect(throttle.due("2", 1_000)).toBe(true);
    throttle.forget("1");
    expect(throttle.due("1", 2_000)).toBe(true);
    expect(throttle.due("1", SYNC_INTERVAL_MS + 3_000)).toBe(true);
  });
});

const withPrefix = (prefix: number[], size = 64): Uint8Array => {
  const bytes = new Uint8Array(size);
  bytes.set(prefix);
  return bytes;
};

describe("the picture", () => {
  test("accepts jpeg, png and webp by their first bytes", () => {
    expect(sniffAvatar(withPrefix([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
    expect(sniffAvatar(withPrefix([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe(
      "image/png",
    );
    const webp = withPrefix([0x52, 0x49, 0x46, 0x46]);
    webp.set([0x57, 0x45, 0x42, 0x50], 8);
    expect(sniffAvatar(webp)).toBe("image/webp");
  });

  test("refuses svg, other text, empty and oversize", () => {
    const svg = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg"></svg>');
    expect(sniffAvatar(svg)).toBeNull();
    expect(sniffAvatar(new Uint8Array(0))).toBeNull();
    expect(sniffAvatar(withPrefix([0xff, 0xd8, 0xff], MAX_AVATAR_BYTES + 1))).toBeNull();
  });
});
