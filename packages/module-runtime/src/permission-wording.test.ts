import { describe, expect, test } from "bun:test";
import { LOCALES, permissionWording } from "@mosaic/i18n";
import en from "@mosaic/i18n/messages/en.json";
import ru from "@mosaic/i18n/messages/ru.json";
import { type Manifest, ManifestSchema } from "@mosaic/sdk";
import { describePermissions, PERMISSION_IDS } from "./permissions.ts";

const TEXTS = { ru: ru.modules.permissions, en: en.modules.permissions };

type PermissionId = (typeof PERMISSION_IDS)[number];

/** every key of the manifest's permissions and the kinds it shows up as; a new key fails typecheck and this test */
const SHOWN_AS = {
  network: ["network"],
  web: ["web"],
  secrets: ["secrets"],
  oauth: ["oauth"],
  vault: ["vault"],
  attachments: ["attachments"],
  ai: ["ai"],
  aiProvider: ["aiProvider"],
  scheduler: ["scheduler"],
  artifacts: ["artifacts"],
  notify: ["notify"],
  notifyUrgent: ["notifyUrgent"],
  events: ["events"],
  modules: ["modules"],
  telegram: ["telegramInbox"],
  memory: ["memory"],
  calendar: ["calendar", "calendarWrite"],
} as const satisfies Record<keyof Manifest["permissions"], readonly PermissionId[]>;

const everything = ManifestSchema.parse({
  manifestVersion: 1,
  id: "acme.all",
  slug: "all",
  name: { ru: "Всё", en: "All" },
  version: "1.0.0",
  description: { ru: "Всё", en: "All" },
  author: { name: "Acme" },
  license: "MIT",
  tile: { color: "amber", icon: "star" },
  engines: { mosaic: "*" },
  permissions: {
    network: ["api.acme.test"],
    web: true,
    secrets: ["ACME_KEY"],
    oauth: ["google"],
    vault: true,
    attachments: true,
    ai: { roles: ["fast", "image"], dailyTokens: 20_000 },
    aiProvider: true,
    scheduler: true,
    artifacts: true,
    notify: true,
    notifyUrgent: true,
    events: { subscribe: ["acme.notes/note.created"] },
    modules: { call: ["acme.notes/find"] },
    telegram: { inbox: true },
    memory: { shared: "write" },
    calendar: { read: true, write: true },
  },
  shares: [
    {
      kind: "list",
      title: { ru: "Список", en: "List" },
      entity: "list",
      root: { table: "lists", key: "id" },
    },
  ],
  backend: { entry: "backend/index.js" },
});

describe("permission wording", () => {
  test("every key of the manifest's permissions is shown to the owner", () => {
    expect(Object.keys(everything.permissions).toSorted()).toEqual(
      Object.keys(SHOWN_AS).toSorted(),
    );
    const shown = describePermissions(everything.permissions, everything.shares).map(
      (grant) => grant.id,
    );
    expect(shown.toSorted()).toEqual([...PERMISSION_IDS].toSorted());
  });

  test("every kind has a title and a plain explanation in every language", () => {
    for (const locale of LOCALES) {
      for (const grant of describePermissions(everything.permissions, everything.shares)) {
        const wording = permissionWording(TEXTS[locale], locale, grant);
        expect(wording?.title, `${locale}: ${grant.id}`).toBeTruthy();
        expect(wording?.detail, `${locale}: ${grant.id}`).toBeTruthy();
      }
      for (const level of ["read", "write"]) {
        const wording = permissionWording(TEXTS[locale], locale, { id: "memory", items: [level] });
        expect(wording?.detail, `${locale}: memory ${level}`).toBeTruthy();
      }
    }
  });

  test("a kind with no wording is not shown with an empty text", () => {
    expect(permissionWording(TEXTS.ru, "ru", { id: "teleport", items: [] })).toBeNull();
  });

  test("the scope lists every host, and the AI budget is spelled out with its roles", () => {
    const grants = describePermissions(everything.permissions, everything.shares);
    const network = grants.find((grant) => grant.id === "network");
    const ai = grants.find((grant) => grant.id === "ai");
    if (!network || !ai) throw new Error("missing grants");
    expect(permissionWording(TEXTS.en, "en", network)?.scope).toEqual(["api.acme.test"]);
    const wording = permissionWording(TEXTS.en, "en", ai);
    expect(wording?.detail).toContain("20,000");
    expect(wording?.scope).toEqual(["fast model", "image generation"]);
  });
});
