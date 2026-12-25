import { expect, test } from "bun:test";
import { House } from "@phosphor-icons/react";
import {
  activeMobileTab,
  coreMobileTabs,
  MINI_DEFAULTS,
  moveTab,
  shownTabs,
} from "./mobile-tabs.ts";

const core = coreMobileTabs("miniapp", (label) => label);

test("the Mini App opens the hub home from its first tab", () => {
  const tabs = shownTabs(core, null, MINI_DEFAULTS);
  expect(tabs.map(({ href }) => href)).toEqual(["/", "/tma", "/calendar"]);
  expect(activeMobileTab(tabs, "/", null)).toBe(0);
  expect(activeMobileTab(tabs, "/chat", null)).toBe(1);
});

test("More is not taken for the chat it is nested under", () => {
  const tabs = shownTabs(core, null, MINI_DEFAULTS);
  expect(activeMobileTab(tabs, "/tma/more", null)).toBe(-1);
});

test("saved tabs stay ordered when a module disappears, with Home as an empty fallback", () => {
  expect(
    shownTabs(core, ["notifications", "module:acme", "home"], MINI_DEFAULTS).map(({ id }) => id),
  ).toEqual(["notifications", "home"]);
  expect(shownTabs(core, ["module:acme"], MINI_DEFAULTS).map(({ id }) => id)).toEqual(["home"]);
});

test("up to five saved sections are shown in order", () => {
  const saved = ["home", "notifications", "chat", "calendar", "artifacts", "memory"];
  expect(shownTabs(core, saved, MINI_DEFAULTS).map(({ id }) => id)).toEqual(saved.slice(0, 5));
});

test("the day view and a module section take precedence over their parent tabs", () => {
  const icon = House;
  const tabs = [
    ...core,
    { id: "module:acme", href: "/m/acme" as const, label: "Acme", icon },
    { id: "section:acme/work", href: "/m/acme/work" as const, label: "Work", icon },
  ];
  expect(tabs[activeMobileTab(tabs, "/calendar", "day")]?.id).toBe("today");
  expect(tabs[activeMobileTab(tabs, "/m/acme/work/2", null)]?.id).toBe("section:acme/work");
  expect(activeMobileTab(tabs, "/m/acme-sample", null)).toBe(-1);
});

test("moving a tab stops at the bounds and preserves the other order", () => {
  expect(moveTab(["home", "chat", "calendar"], 0, -1)).toEqual(["home", "chat", "calendar"]);
  expect(moveTab(["home", "chat", "calendar"], 1, -1)).toEqual(["chat", "home", "calendar"]);
  expect(moveTab(["home", "chat", "calendar"], 1, 1)).toEqual(["home", "calendar", "chat"]);
});
