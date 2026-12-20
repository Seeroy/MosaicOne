import { afterAll, beforeAll, expect, setDefaultTimeout, test } from "bun:test";
import { createScopedClient, runAsSystem } from "@mosaic/core";
import { checkUpdates, HubReleases, ModuleCatalog } from "@mosaic/instance";
import { packModule } from "@mosaic/module-pack";
import type { CatalogIndex } from "@mosaic/module-pack/catalog";
import { z } from "zod";
import { apiCall, type ApiHarness, json, OWNER_TELEGRAM_ID, signIn, startApi } from "./harness.ts";

// the catalog of packages: what it offers, the file it gives, and what is told about newer versions

setDefaultTimeout(120_000);

const PING = new URL("../../../packages/module-runtime/test/fixtures/ping-module/", import.meta.url)
  .pathname;

const Catalog = z.object({
  enabled: z.boolean(),
  failed: z.boolean(),
  modules: z.array(
    z.object({
      slug: z.string(),
      version: z.string(),
      installedVersion: z.string().nullable(),
      state: z.string(),
    }),
  ),
  pulled: z.array(z.object({ moduleId: z.string() })),
});
const Package = z.object({ archiveBase64: z.string() });

let api: ApiHarness;
let site: ReturnType<typeof Bun.serve>;
let index: CatalogIndex;
let archive: Uint8Array<ArrayBuffer>;
let served: "well" | "another file" | "nothing" = "well";
let owner = "";

const call = apiCall(
  () => `${api.base}/api`,
  () => owner,
);
const check = async (): Promise<z.output<typeof Catalog>> =>
  json(await call("POST", "/modules/catalog/check"), Catalog);

const github = async (): Promise<Response> =>
  Response.json([
    {
      tag_name: "v99.0.0",
      name: null,
      body: "- new",
      html_url: "https://github.com/acme/hub/releases/v99.0.0",
      published_at: "2026-12-07T10:00:00Z",
      prerelease: false,
      draft: false,
    },
  ]);

beforeAll(async () => {
  const packed = await packModule(PING);
  archive = new Uint8Array(packed.archive);
  const { manifest, sha256 } = packed;
  index = {
    schemaVersion: 1,
    generatedAt: new Date().toISOString(),
    modules: [
      {
        moduleId: manifest.id,
        slug: manifest.slug,
        name: manifest.name,
        description: manifest.description,
        version: manifest.version,
        author: manifest.author.name,
        license: manifest.license,
        tile: manifest.tile,
        engine: manifest.engines.mosaic,
        dependencies: {},
        file: "packages/ping.mosaicmod",
        sha256,
        size: archive.byteLength,
        source: null,
        changelog: [],
      },
    ],
    blocked: [],
  };
  site = Bun.serve({
    port: 0,
    fetch: (request) => {
      if (served === "nothing") return new Response("down", { status: 503 });
      const { pathname } = new URL(request.url);
      if (pathname === "/shelf/index.json") return Response.json(index);
      if (pathname !== "/shelf/packages/ping.mosaicmod") return new Response("", { status: 404 });
      return new Response(served === "well" ? archive : "another file");
    },
  });
  api = await startApi({ catalogUrl: `http://localhost:${site.port}/shelf/index.json` });
  owner = await signIn(api);
});

afterAll(async () => {
  await api?.stop();
  await site?.stop(true);
});

test("the catalog is for the administrator in a browser", async () => {
  expect((await fetch(`${api.base}/api/modules/catalog`)).status).toBe(401);
});

test("a package of the catalog is downloaded, reviewed and installed as a file would be", async () => {
  const before = await json(await call("GET", "/modules/catalog"), Catalog);
  expect(before).toMatchObject({ enabled: true, failed: false });
  expect(before.modules).toMatchObject([{ slug: "ping", installedVersion: null, state: "new" }]);

  const { archiveBase64 } = await json(await call("GET", "/modules/catalog/ping/package"), Package);
  const installed = await call("POST", "/modules/packages", {
    archiveBase64,
    confirmUnsigned: true,
  });
  expect(installed.status).toBe(201);
  expect((await check()).modules).toMatchObject([{ installedVersion: "0.1.0", state: "current" }]);
});

test("a file that is not the listed one is refused, and so is one that is not listed", async () => {
  served = "another file";
  const wrong = await call("GET", "/modules/catalog/ping/package");
  expect(wrong.status).toBe(502);
  expect(await wrong.json()).toMatchObject({ code: "MODULE_CATALOG_UNAVAILABLE" });
  served = "well";
  expect((await call("GET", "/modules/catalog/absent/package")).status).toBe(404);
});

test("a catalog that is down leaves the last list in place", async () => {
  served = "nothing";
  const kept = await check();
  expect(kept.failed).toBe(true);
  expect(kept.modules).toHaveLength(1);
  served = "well";
  expect((await check()).failed).toBe(false);
});

test("a newer package and a newer hub are told once, a hub that is too old is said so", async () => {
  const [module] = index.modules;
  if (!module) throw new Error("the fixture is empty");
  module.version = "9.0.0";
  module.engine = ">=99.0.0";
  expect((await check()).modules).toMatchObject([{ state: "incompatible" }]);
  module.engine = ">=1.0.0";
  expect((await check()).modules).toMatchObject([{ state: "update" }]);

  index.blocked = [{ moduleId: module.moduleId, reason: { ru: "Опасен", en: "Harmful" } }];
  const db = createScopedClient(api.databaseUrl);
  const updates = {
    catalog: new ModuleCatalog(db, `http://localhost:${site.port}/shelf/index.json`, fetch),
    releases: new HubReleases(db, true, github),
  };
  expect(await checkUpdates(db, updates)).toBe(3);
  expect(await checkUpdates(db, updates)).toBe(0);
  const notices = await runAsSystem(() =>
    db.notification.findMany({
      where: { user: { telegramId: OWNER_TELEGRAM_ID }, dedupeKey: { not: null } },
      orderBy: { dedupeKey: "asc" },
      select: { dedupeKey: true, critical: true },
    }),
  );
  expect(notices.map(({ dedupeKey, critical }) => [dedupeKey?.split(":")[0], critical])).toEqual([
    ["hub-update", false],
    ["module-pulled", true],
    ["module-updates", false],
  ]);
  // removed from the list is not "never told"
  await runAsSystem(() => db.notification.deleteMany({ where: { dedupeKey: { not: null } } }));
  expect(await checkUpdates(db, updates)).toBe(0);
  expect((await check()).pulled).toEqual([{ moduleId: module.moduleId }]);
  await db.$disconnect();

  const about = await call("GET", "/about");
  expect(await about.json()).toMatchObject({
    update: { state: "available", latest: { version: "99.0.0" } },
  });
  const marked = await call("GET", "/updates");
  expect(await marked.json()).toEqual({ hub: "99.0.0", modules: 1 });
});
