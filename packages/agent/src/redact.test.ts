import { expect, test } from "bun:test";
import { redactSecrets } from "./redact.ts";

test("a bot token inside a Bot API address is hidden", () => {
  const address = "https://api.telegram.org/bot123456789:AAHdqTcvCH1vGWJxfSeofSAs0K5PALDsaw/getMe";
  expect(redactSecrets(address)).toBe("https://api.telegram.org/bot[hidden]/getMe");
});

const hidden = (text: string): boolean => redactSecrets(text).includes("[hidden]");

test("well-known key formats are hidden wherever they stand", () => {
  const keys = [
    `AIza${"Sy".padEnd(35, "a")}`,
    `sk_live_${"a1B2".repeat(6)}`,
    `rk_test_${"a1B2".repeat(6)}`,
    `ghp_${"a1B2".repeat(6)}`,
    `github_pat_${"a1B2c3".repeat(6)}`,
    "xoxb-1234567890-abcdefghij",
    "xapp-1-A0123456789-abcdef",
    "eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTY3ODkw.SflKxwRJSMeKKF2QT4fw",
    `1234567890:${"A".repeat(35)}`,
  ];
  for (const key of keys) {
    expect(redactSecrets(`token ${key} done`)).toBe("token [hidden] done");
  }
});

test("a credential header loses its value and keeps its name", () => {
  expect(redactSecrets("Authorization: Bearer abcdefghijklmnop1234")).toBe(
    "Authorization: [hidden]",
  );
  expect(redactSecrets('{"x-api-key":"abcdefghijklmnop1234"}')).toBe('{"x-api-key":"[hidden]"}');
  expect(redactSecrets("authorization=Basic dXNlcjpwYXNzd29yZDEyMzQ=")).toBe(
    "authorization=[hidden]",
  );
});

test("ordinary words, ids and times stay as they are", () => {
  const plain = [
    "authorization is required for this page",
    "01a227a9-c540-750d-9497-9565d6a3dca6",
    "The Authorization header was missing",
    "sk_live is a prefix",
    "internationalization-and-localization-of-the-interface",
    "meeting at 12:30 about task_list_review_and_planning_2026",
    "https://example.acme.test/path/to/AIzaNotAKeyHere",
    "1234567890:short",
  ];
  for (const text of plain) expect(hidden(text)).toBe(false);
});
