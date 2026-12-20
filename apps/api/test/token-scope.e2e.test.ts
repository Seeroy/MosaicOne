import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { IS_PUBLIC, totpCode, totpStep } from "@mosaic/core";
import { ModuleManager } from "@mosaic/module-runtime";
import { RequestMethod } from "@nestjs/common";
import { ModulesContainer } from "@nestjs/core";
import { z } from "zod";
import {
  allows,
  permissionsOf,
  refusedSections,
  TOKEN_ACCESS,
  TOKEN_SECTIONS,
  type TokenAccess,
  type TokenPermissions,
} from "../src/auth/token-scope.ts";
import { type ApiHarness, startApi, signIn } from "./harness.ts";

let api: ApiHarness;
let cookie = "";

const Created = z.object({ token: z.object({ id: z.string() }), secret: z.string() });

beforeAll(async () => {
  api = await startApi();
  cookie = await signIn(api);
  const setup = z
    .object({ secret: z.string() })
    .parse(await (await session("POST", "/security/totp/setup")).json());
  await session("POST", "/security/totp/enable", {
    code: totpCode(setup.secret, totpStep(new Date())),
  });
  for (const module of ["notes", "tasks"]) {
    await api.installModule(
      new URL(`../../../modules/${module}/`, import.meta.url).pathname,
      "builtin",
    );
  }
  // the one fixture with a search provider
  await api.installModule(new URL("./fixtures/hub-module/", import.meta.url).pathname, "builtin");
}, 180_000);

afterAll(async () => {
  await api?.stop();
}, 60_000);

const session = (method: string, path: string, body?: unknown): Promise<Response> =>
  fetch(`${api.base}/api${path}`, {
    method,
    headers: { cookie, ...(body !== undefined && { "content-type": "application/json" }) },
    ...(body !== undefined && { body: JSON.stringify(body) }),
  });
const withToken = (secret: string, method: string, path: string): Promise<Response> =>
  fetch(`${api.base}/api${path}`, { method, headers: { authorization: `Bearer ${secret}` } });

async function mint(permissions: TokenPermissions, modules: string[] = []): Promise<string> {
  const answer = await session("POST", "/tokens", { name: "Script", permissions, modules });
  return Created.parse(await answer.json()).secret;
}

interface Route {
  name: string;
  method: string;
  path: string;
  open: boolean;
  access: TokenAccess | undefined;
}

const Access: z.ZodType<TokenAccess> = z.union([
  z.object({ kind: z.literal("session") }),
  z.object({
    kind: z.literal("section"),
    section: z.enum(TOKEN_SECTIONS),
    level: z.enum(["read", "write"]).optional(),
  }),
]);

const join = (...parts: string[]): string =>
  `/${parts
    .flatMap((part) => part.split("/"))
    .filter((part) => part !== "")
    .join("/")}`;

/** Every route the running application has, with what it declares about tokens */
function routes(): Route[] {
  const found: Route[] = [];
  for (const module of api.app.get(ModulesContainer).values()) {
    for (const { metatype } of module.controllers.values()) {
      if (typeof metatype !== "function") continue;
      const prefix = z.string().catch("").parse(Reflect.getMetadata("path", metatype));
      const prototype: object = metatype.prototype;
      for (const key of Object.getOwnPropertyNames(prototype)) {
        if (key === "constructor") continue;
        const handler: unknown = Object.getOwnPropertyDescriptor(prototype, key)?.value;
        if (typeof handler !== "function") continue;
        const path = z.string().safeParse(Reflect.getMetadata("path", handler));
        if (!path.success) continue;
        const method = z.number().parse(Reflect.getMetadata("method", handler));
        const read = (symbol: symbol): unknown =>
          Reflect.getMetadata(symbol, handler) ?? Reflect.getMetadata(symbol, metatype);
        found.push({
          name: `${metatype.name}.${key}`,
          method: method === RequestMethod.ALL ? "GET" : (RequestMethod[method] ?? "GET"),
          path: join(prefix, path.data),
          open: read(IS_PUBLIC) === true,
          access: Access.optional().parse(read(TOKEN_ACCESS)),
        });
      }
    }
  }
  return found;
}

const concrete = (path: string): string =>
  path
    .replace(":slug", "notes")
    .replace("*path", "notes")
    .replaceAll(/:\w+/g, "01920000-0000-7000-8000-000000000000");

const refused = async (body: Record<string, unknown>): Promise<unknown> => {
  const answer = await session("POST", "/tokens", { name: "x", ...body });
  expect(answer.status).toBe(400);
  return answer.json();
};

describe("what a token reaches", () => {
  test("every route says what it is for a token: open, a section, or the owner's session only", () => {
    const all = routes();
    expect(all.length).toBeGreaterThan(90);
    expect(all.filter((route) => !route.open && !route.access).map((route) => route.name)).toEqual(
      [],
    );
  });

  test("security, sessions, tokens, provider keys, privacy, HTML pages and the owner's data are session only", () => {
    const guarded =
      /^\/(security|auth|tokens|data|privacy|onboarding|tour|ai\/providers|ai\/balances|home\/pages|artifacts\/:id\/storage)/;
    const loose = routes().filter(
      (route) => !route.open && guarded.test(route.path) && route.access?.kind !== "session",
    );
    expect(loose.map((route) => route.name)).toEqual([]);
  });

  test("a token is refused on every route its one section does not cover", async () => {
    const permissions: TokenPermissions = { usage: "read" };
    const secret = await mint(permissions);
    const wrong: string[] = [];
    for (const route of routes()) {
      if (route.open) continue;
      const granted =
        route.access?.kind === "section" &&
        allows(
          { permissions, modules: [] },
          route.access.section,
          route.access.level ?? (route.method === "GET" ? "read" : "write"),
        );
      const response = await withToken(secret, route.method, concrete(route.path));
      await response.body?.cancel();
      if ((response.status === 403) === granted) {
        wrong.push(`${route.method} ${route.path} ${response.status}`);
      }
    }
    expect(wrong).toEqual([]);
  }, 60_000);

  test("a module-limited token reaches its module, and search and the registry show only it", async () => {
    const userId = String((await api.admin.query('SELECT id FROM "user" LIMIT 1')).rows[0]?.id);
    await api.app
      .get(ModuleManager, { strict: false })
      .callTool("hub.add", { text: "Oat milk" }, { userId, locale: "ru", timeZone: "UTC" });
    const mine = await mint({ modules: "read" }, ["tasks"]);
    expect((await withToken(mine, "GET", "/m/notes/notes")).status).toBe(403);
    for (const path of ["/conversations", "/memory/files", "/calendar/calendars", "/audit"]) {
      expect((await withToken(mine, "GET", path)).status).toBe(403);
    }
    const Groups = z.object({ groups: z.array(z.object({ module: z.string() })) });
    const searched = async (secret: string): Promise<string[]> =>
      Groups.parse(await (await withToken(secret, "GET", "/search?q=oat")).json()).groups.map(
        (group) => group.module,
      );
    expect(await searched(mine)).toEqual([]);
    expect(await searched(await mint({ modules: "read" }, ["hub"]))).toEqual(["hub"]);
    const registry = z
      .object({ modules: z.array(z.object({ slug: z.string() })) })
      .parse(await (await withToken(mine, "GET", "/modules/registry")).json());
    expect(registry.modules.map((module) => module.slug)).toEqual(["tasks"]);
    const listing = await mint({ settings: "read" }, ["tasks"]);
    const packages = z
      .object({ packages: z.array(z.object({ slug: z.string() })) })
      .parse(await (await withToken(listing, "GET", "/modules/packages")).json());
    expect(packages.packages.map((item) => item.slug)).toEqual(["tasks"]);
  });

  test("a grant that could not work is refused when the token is made", async () => {
    expect(await refused({ permissions: { chats: "write" } })).toMatchObject({
      errors: [{ path: "permissions.chats" }],
    });
    await refused({ permissions: { memory: "read" }, modules: ["notes"] });
    await refused({ permissions: {} });
    await refused({ permissions: { journal: "write" } });
  });

  test("old tokens are narrowed by the migration: a module limit keeps nothing of the core", async () => {
    const sql = await Bun.file(
      new URL(
        "../../../packages/db/prisma/migrations/20261203071729_api_token_permissions/migration.sql",
        import.meta.url,
      ),
    ).text();
    const client = await api.admin.connect();
    const Rows = z.array(
      z.object({ modules: z.array(z.string()), permissions: z.record(z.string(), z.string()) }),
    );
    try {
      await client.query("CREATE SCHEMA old_tokens; SET search_path = old_tokens");
      await client.query("CREATE TABLE api_token (level text, modules text[])");
      await client.query(
        "INSERT INTO api_token VALUES ('write', '{notes}'), ('write', '{}'), ('read', '{}')",
      );
      await client.query(sql);
      const rows = Rows.parse((await client.query("SELECT * FROM api_token")).rows);
      expect(rows[0]?.permissions).toEqual({ modules: "write" });
      for (const row of rows) {
        const permissions = permissionsOf(row.permissions);
        expect(refusedSections({ permissions, modules: row.modules })).toEqual([]);
      }
      for (const [index, level] of [
        [1, "write"],
        [2, "read"],
      ] as const) {
        expect(Object.keys(rows[index]?.permissions ?? {}).toSorted()).toEqual(
          TOKEN_SECTIONS.toSorted(),
        );
        expect(rows[index]?.permissions["modules"]).toBe(level);
        expect(rows[index]?.permissions["journal"]).toBe("read");
      }
    } finally {
      await client.query("RESET search_path; DROP SCHEMA IF EXISTS old_tokens CASCADE");
      client.release();
    }
  });
});
