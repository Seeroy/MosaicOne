import { describe, expect, test } from "bun:test";
import { appLinkPath, appLinksIn, withoutAppLinks } from "./app-links.ts";

const ID = "d7827808-6a1c-4c9e-9b0e-1f2a3b4c5d6e";

describe("appLinkPath", () => {
  test("screens of the hub pass as they are", () => {
    for (const path of [
      `/m/tasks/${ID}`,
      "/c/abc?message=42",
      "/memory?file=notes%2Fwork.md",
      "/calendar",
    ])
      expect(appLinkPath(path)).toBe(path);
  });

  test("anything that may leave the app or hide a path is refused", () => {
    for (const href of [
      "//evil.test/x",
      "/\\evil.test",
      "/%5Cevil.test",
      "/%2F%2Fevil.test",
      "/%252F%252Fevil.test",
      "/m/%2e%2e/settings",
      "/m/../settings",
      "javascript:alert(1)",
      "https://evil.test",
      "evil.test/m/x",
      "/m/x\ty",
      "/m/x y",
      '/m/x"onclick',
      "/m/x%0a",
      `/${"a".repeat(400)}`,
    ])
      expect(appLinkPath(href)).toBeNull();
  });
});

describe("links of an answer", () => {
  const answer = `Карточки: [VPN](/m/tasks/${ID}), [Buy milk](/m/tasks/${ID}) и [сайт](https://acme.test), [фальшивка](//evil.test)`;

  test("each app path once, in order, with its words", () => {
    expect(appLinksIn(answer)).toEqual([{ label: "VPN", path: `/m/tasks/${ID}` }]);
  });

  test("only app links lose their address, the rest stays as it was", () => {
    expect(withoutAppLinks(answer)).toBe(
      "Карточки: VPN, Buy milk и [сайт](https://acme.test), [фальшивка](//evil.test)",
    );
  });
});
