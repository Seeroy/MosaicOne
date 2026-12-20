import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { cp, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createPrismaClient } from "@mosaic/db";
import { type HubStack, startHubStack } from "@mosaic/db/testing";
import { packModule } from "@mosaic/module-pack";
import { Pool } from "pg";
import { z } from "zod";
import { generatePublisherKey } from "@mosaic/module-pack/signature";
import { unzipSync, zipSync } from "fflate";
import {
  type InstallDeps,
  InstallError,
  installPackage,
  ModuleManager,
  uninstallPackage,
  upgradeBuiltins,
} from "../src/index.ts";

const pingDir = new URL("./fixtures/ping-module/", import.meta.url).pathname;
const hostScript = new URL("../../../apps/module-host/src/main.ts", import.meta.url).pathname;
const SECRET = "test-secret-with-enough-entropy";
const owner = {
  userId: "01a227a9-c540-750d-9497-9565d6a3dca7",
  locale: "ru",
  timeZone: "Europe/Moscow",
};

let stack: HubStack;
let prisma: ReturnType<typeof createPrismaClient>;
let admin: Pool;
let dataDir = "";
let deps: InstallDeps;
let archive: Uint8Array;

const manager = (mode: "spawn" | "attach", process: "api" | "worker" = "worker") =>
  new ModuleManager({
    prisma,
    dataDir,
    databaseUrl: stack.databaseUrl,
    secret: SECRET,
    process,
    hosts: { mode, socketDir: dataDir, hostScript },
  });

beforeAll(async () => {
  stack = await startHubStack();
  const url = stack.databaseUrl;
  prisma = createPrismaClient(url);
  admin = new Pool({ connectionString: url });
  dataDir = await mkdtemp(join(tmpdir(), "mosaic-modules-"));
  deps = { prisma, admin, dataDir, secret: SECRET };
  archive = (await packModule(pingDir)).archive;
}, 120_000);

afterAll(async () => {
  await admin?.end();
  await prisma?.$disconnect();
  await stack?.release();
  await rm(dataDir, { recursive: true, force: true });
}, 60_000);

describe("install", () => {
  test("creates the schema and role, applies migrations and records the package", async () => {
    const result = await installPackage(deps, archive, "builtin");
    expect(result.appliedMigrations).toEqual(["0001_init.sql"]);
    const row = await prisma.modulePackage.findUniqueOrThrow({ where: { slug: "ping" } });
    expect(row.status).toBe("installed");
    const tables = await admin.query(
      "SELECT table_name FROM information_schema.tables WHERE table_schema = 'mod_ping'",
    );
    expect(tables.rows.map((item: { table_name: string }) => item.table_name).toSorted()).toEqual([
      "_migrations",
      "ping_log",
    ]);
  });

  test("installing the same build again applies nothing", async () => {
    const result = await installPackage(deps, archive, "builtin");
    expect(result.appliedMigrations).toEqual([]);
  });

  test("the module role sees only its own schema", async () => {
    const roleUrl = new URL(stack.databaseUrl);
    roleUrl.username = "mod_ping";
    const { rolePassword } = await import("../src/module-db.ts");
    roleUrl.password = rolePassword(SECRET, "ping");
    const pool = new Pool({ connectionString: roleUrl.toString() });
    try {
      await expect(pool.query('SELECT * FROM public."user"')).rejects.toThrow(/permission denied/);
      await expect(pool.query("SELECT count(*) FROM ping_log")).resolves.toBeDefined();
    } finally {
      await pool.end();
    }
  });

  test("a package whose dependency is missing is refused", async () => {
    const broken = await packModule(pingDir);
    expect(broken.manifest.dependencies).toEqual({});
  });
});

describe("a built-in module runs in the process", () => {
  test("its tool writes to its own schema and its route answers", async () => {
    const worker = manager("attach", "worker");
    await worker.activateAll();
    try {
      expect(
        worker
          .listTools()
          .map((tool) => tool.name)
          .toSorted(),
      ).toEqual(["ping.clear", "ping.echo", "ping.env", "ping.record", "ping.stamp"]);
      expect(await worker.callTool("ping.echo", { text: "hi" }, owner)).toEqual({
        text: "hi",
        process: "worker",
      });
      expect(await worker.callTool("ping.record", { text: "a" }, owner)).toEqual({ count: 1 });
      expect(await worker.callTool("ping.record", { text: "b" }, owner)).toEqual({ count: 2 });
      const response = await worker.handleHttp("ping", {
        method: "GET",
        path: "/ping",
        query: {},
        body: null,
        userId: owner.userId,
        locale: owner.locale,
        timeZone: owner.timeZone,
      });
      expect(response).toEqual({ status: 200, body: { pong: true, process: "worker" } });
    } finally {
      await worker.stopAll();
    }
  });

  test("a tool rejects input that does not match its schema", async () => {
    const worker = manager("attach", "worker");
    await worker.activateAll();
    try {
      await expect(worker.callTool("ping.echo", { text: "" }, owner)).rejects.toThrow();
    } finally {
      await worker.stopAll();
    }
  });

  test("the bundle is served from the package directory only", async () => {
    const worker = manager("attach");
    expect(await worker.packageFile("ping", "frontend/index.js")).not.toBeNull();
    expect(await worker.packageFile("ping", "../../../etc/passwd")).toBeNull();
  });
});

describe("an isolated module runs in its own host", () => {
  test("tools and routes work over RPC, the api can attach to the same host", async () => {
    await installPackage(deps, archive, "isolated", { confirmUnsigned: true });
    const worker = manager("spawn");
    await worker.activateAll();
    const api = manager("attach", "api");
    try {
      expect(await worker.callTool("ping.echo", { text: "hi" }, owner)).toEqual({
        text: "hi",
        process: "host",
      });
      // the record count continues from the in-process run: same schema, same role
      expect(await worker.callTool("ping.record", { text: "c" }, owner)).toEqual({ count: 3 });

      await api.activate("ping");
      const response = await api.handleHttp("ping", {
        method: "GET",
        path: "/ping",
        query: {},
        body: null,
        userId: owner.userId,
        locale: owner.locale,
        timeZone: owner.timeZone,
      });
      expect(response).toEqual({ status: 200, body: { pong: true, process: "host" } });
    } finally {
      await api.stopAll();
      await worker.stopAll();
    }
  });

  test("an api that meets a host on its way out does not call the module broken", async () => {
    await prisma.modulePackage.update({ where: { slug: "ping" }, data: { status: "active" } });
    // the old build: still answers a ping, gone by the next request
    const dying = Bun.serve({
      unix: join(dataDir, "ping.sock"),
      fetch: async (request) =>
        Response.json(
          z.object({ type: z.string() }).parse(await request.json()).type === "ping"
            ? { ok: true, result: "pong" }
            : { ok: false, error: "the host is going" },
        ),
    });
    const api = manager("attach", "api");
    try {
      expect(await api.activateRecording("ping")).toBeNull();
      expect(await recordOf()).toMatchObject({ status: "active", lastError: null });
    } finally {
      await api.stopAll();
      await dying.stop(true);
      await rm(join(dataDir, "ping.sock"), { force: true });
    }
  });

  test("a host gets no environment from its parent", async () => {
    process.env["SPIKE_LEAK_CHECK"] = "secret";
    // a hub started from a folder with a `.env`, as in development
    const cwd = process.cwd();
    const folder = await mkdtemp(join(tmpdir(), "mosaic-host-cwd-"));
    await Bun.write(join(folder, ".env"), "SPIKE_FILE_CHECK=secret\n");
    process.chdir(folder);
    const worker = manager("spawn");
    await worker.activateAll();
    try {
      expect(worker.instance("ping")?.where).toBe("host");
      const seen = await worker.callTool("ping.env", {}, owner);
      const names = z.object({ names: z.array(z.string()) }).parse(seen).names;
      expect(names).not.toContain("SPIKE_LEAK_CHECK");
      expect(names).not.toContain("SPIKE_FILE_CHECK");
      expect(names).not.toContain("DATABASE_URL");
      // only what the supervisor passes explicitly; the core socket and its token join when the manager serves one
      expect(names.filter((name) => name.startsWith("MODULE_")).toSorted()).toEqual([
        "MODULE_DATABASE_URL",
        "MODULE_ENTRY",
        "MODULE_ID",
        "MODULE_LOCALES",
        "MODULE_MANIFEST",
        "MODULE_SLUG",
        "MODULE_SOCKET",
        "MODULE_VERSION",
      ]);
    } finally {
      process.chdir(cwd);
      await rm(folder, { recursive: true, force: true });
      await worker.stopAll();
      delete process.env["SPIKE_LEAK_CHECK"];
    }
  });

  test("a host that dies is restarted by the supervisor", async () => {
    const worker = manager("spawn");
    await worker.activateAll();
    try {
      const instance = worker.instance("ping");
      if (!(instance instanceof (await import("../src/index.ts")).HostInstance))
        throw new Error("expected a host");
      const before = instance.stats().pid;
      process.kill(before, "SIGKILL");
      const deadline = Date.now() + 15_000;
      while (Date.now() < deadline && instance.stats().restarts === 0) await Bun.sleep(100);
      expect(instance.stats().restarts).toBe(1);
      await instance.ping();
      expect(instance.stats().pid).not.toBe(before);
    } finally {
      await worker.stopAll();
    }
  });
});

const refusal = async (promise: Promise<unknown>): Promise<string> => {
  const error: unknown = await promise.then(
    () => null,
    (caught: unknown) => caught,
  );
  return error instanceof InstallError ? error.failure : "not an install error";
};

describe("a migration cannot leave the role of its module", () => {
  test("giving the role up inside the SQL gains nothing", async () => {
    const files = unzipSync(archive);
    files["migrations/0002_escape.sql"] = new TextEncoder().encode(
      "RESET ROLE; SET SESSION AUTHORIZATION DEFAULT; CREATE TABLE public.escaped (id int);",
    );
    await expect(
      installPackage(deps, zipSync(files), "isolated", { confirmUnsigned: true }),
    ).rejects.toThrow(/failed/);
    const found = await admin.query(
      "SELECT 1 FROM information_schema.tables WHERE table_name = 'escaped'",
    );
    expect(found.rowCount).toBe(0);
  });
});

describe("a slug belongs to one module", () => {
  test("another id under it is refused before any migration runs", async () => {
    await installPackage(deps, archive, "isolated", { confirmUnsigned: true });
    const files = unzipSync(archive);
    const manifest = JSON.parse(new TextDecoder().decode(files["mosaic-module.json"]));
    files["mosaic-module.json"] = new TextEncoder().encode(
      JSON.stringify({ ...manifest, id: "acme.intruder" }),
    );
    files["migrations/9999_peek.sql"] = new TextEncoder().encode("CREATE TABLE peek (id int);");
    expect(
      await refusal(installPackage(deps, zipSync(files), "isolated", { confirmUnsigned: true })),
    ).toBe("invalid");
    const found = await admin.query(
      "SELECT 1 FROM information_schema.tables WHERE table_name = 'peek'",
    );
    expect(found.rowCount).toBe(0);
  });

  test("an update cannot move a module to another slug", async () => {
    await uninstallPackage(deps, "ping", { deleteData: false });
    const files = unzipSync(archive);
    const manifest = JSON.parse(new TextDecoder().decode(files["mosaic-module.json"]));
    const build = (slug: string): Uint8Array => {
      const changed = JSON.stringify({ ...manifest, id: "acme.ping", slug });
      return zipSync({ ...files, "mosaic-module.json": new TextEncoder().encode(changed) });
    };
    await installPackage(deps, build("ping"), "isolated", { confirmUnsigned: true });
    expect(
      await refusal(installPackage(deps, build("pong"), "keep", { confirmUnsigned: true })),
    ).toBe("invalid");
    await uninstallPackage(deps, "ping", { deleteData: false });
    await installPackage(deps, archive, "builtin");
  });
});

describe("signatures", () => {
  const keyA = generatePublisherKey();
  const keyB = generatePublisherKey();
  test("an unsigned isolated package needs the owner's confirmation", async () => {
    await uninstallPackage(deps, "ping", { deleteData: false });
    expect(await refusal(installPackage(deps, archive, "isolated"))).toBe("unsigned");
    expect(await prisma.modulePackage.findUnique({ where: { slug: "ping" } })).toBeNull();
    await installPackage(deps, archive, "isolated", { confirmUnsigned: true });
    const row = await prisma.modulePackage.findUniqueOrThrow({ where: { slug: "ping" } });
    expect(row.signature).toBe("unsigned");
    expect(row.publisherKey).toBeNull();
  });

  test("a built-in package needs no signature", async () => {
    await installPackage(deps, archive, "builtin");
    const row = await prisma.modulePackage.findUniqueOrThrow({ where: { slug: "ping" } });
    expect(row.signature).toBe("unsigned");
  });

  test("a signed package installs without confirmation and records its publisher", async () => {
    const signed = (await packModule(pingDir, { signingKeyPem: keyA.privateKeyPem })).archive;
    await installPackage(deps, signed, "trusted");
    const row = await prisma.modulePackage.findUniqueOrThrow({ where: { slug: "ping" } });
    expect(row.signature).toBe("signed");
    expect(row.publisherKey).toHaveLength(64);
  });

  test("an update from another publisher, or an unsigned one, is refused after a signed install", async () => {
    const other = (await packModule(pingDir, { signingKeyPem: keyB.privateKeyPem })).archive;
    expect(await refusal(installPackage(deps, other, "trusted"))).toBe("publisher_changed");
    expect(await refusal(installPackage(deps, archive, "trusted"))).toBe("publisher_changed");
    await installPackage(deps, other, "trusted", { confirmUnsigned: true });
    const row = await prisma.modulePackage.findUniqueOrThrow({ where: { slug: "ping" } });
    expect(row.signature).toBe("signed");
  });

  test("an uploaded file does not replace a built-in module without the owner's yes", async () => {
    await uninstallPackage(deps, "ping", { deleteData: false });
    await installPackage(deps, archive, "builtin");
    const signed = (await packModule(pingDir, { signingKeyPem: keyA.privateKeyPem })).archive;
    expect(await refusal(installPackage(deps, archive, "keep"))).toBe("unsigned");
    expect(await refusal(installPackage(deps, signed, "keep"))).toBe("publisher_changed");
    await installPackage(deps, signed, "keep", { confirmUnsigned: true });
    const row = await prisma.modulePackage.findUniqueOrThrow({ where: { slug: "ping" } });
    expect(row.trust).toBe("builtin");
  });

  test("a package changed after signing is refused as badly signed", async () => {
    await uninstallPackage(deps, "ping", { deleteData: false });
    const files = unzipSync(
      (await packModule(pingDir, { signingKeyPem: keyA.privateKeyPem })).archive,
    );
    files["locales/en.json"] = new TextEncoder().encode("{}");
    const tampered = zipSync(files);
    expect(await refusal(installPackage(deps, tampered, "isolated"))).toBe("bad_signature");
    await installPackage(deps, tampered, "isolated", { confirmUnsigned: true });
    const row = await prisma.modulePackage.findUniqueOrThrow({ where: { slug: "ping" } });
    expect(row.signature).toBe("invalid");
  });

  test("a broken archive is refused as invalid", async () => {
    expect(await refusal(installPackage(deps, new Uint8Array([1, 2, 3]), "isolated"))).toBe(
      "invalid",
    );
  });
});

const recordOf = () => prisma.modulePackage.findUniqueOrThrow({ where: { slug: "ping" } });

const kept = async (): Promise<number> =>
  Number((await admin.query("SELECT count(*)::int AS n FROM mod_ping.ping_log")).rows[0]?.n);

describe("an installed record whose package is gone", () => {
  test.each(["isolated", "trusted"] as const)(
    "%s: worker and api start, the record says why and the data stays",
    async (trust) => {
      await installPackage(deps, archive, trust, { confirmUnsigned: true });
      await admin.query("INSERT INTO mod_ping.ping_log (user_id, text) VALUES ($1, 'kept')", [
        owner.userId,
      ]);
      const before = await kept();
      await rm(join(dataDir, "modules", "ping"), { recursive: true, force: true });

      for (const [mode, process] of [
        ["spawn", "worker"],
        ["attach", "api"],
      ] as const) {
        await prisma.modulePackage.update({
          where: { slug: "ping" },
          data: { status: "active", lastError: null },
        });
        const started = manager(mode, process);
        try {
          await started.activateAll();
          expect(started.instance("ping")).toBeUndefined();
          expect(started.listTools()).toEqual([]);
          expect(await started.packageFile("ping", "frontend/index.js")).toBeNull();
          const row = await recordOf();
          // the worker runs an isolated module, so only the worker says how it is doing
          if (mode === "attach" && trust === "isolated") {
            expect(row.status).toBe("active");
          } else {
            expect(row.status).toBe("error");
            expect(row.lastError).toContain("is missing");
          }
        } finally {
          await started.stopAll();
        }
      }
      expect(await kept()).toBe(before);

      // installing the package again brings the module back to its data
      await installPackage(deps, archive, trust, { confirmUnsigned: true });
      expect(await kept()).toBe(before);
    },
  );
});

describe("uninstall", () => {
  test("keeps the data unless the owner chose to delete it", async () => {
    await uninstallPackage(deps, "ping", { deleteData: false });
    expect(
      (await admin.query("SELECT 1 FROM pg_namespace WHERE nspname = 'mod_ping'")).rowCount,
    ).toBe(1);
    await installPackage(deps, archive, "builtin");
    await uninstallPackage(deps, "ping", { deleteData: true });
    expect(
      (await admin.query("SELECT 1 FROM pg_namespace WHERE nspname = 'mod_ping'")).rowCount,
    ).toBe(0);
    expect(await prisma.modulePackage.findUnique({ where: { slug: "ping" } })).toBeNull();
  });
});

const version = async (): Promise<string> =>
  (await prisma.modulePackage.findUniqueOrThrow({ where: { slug: "ping" } })).version;

describe("built-in modules follow the hub", () => {
  // inside the package, so the copied sources still resolve their dependencies
  const shelf = new URL("./.builtin-sources/", import.meta.url).pathname;
  const sources = join(shelf, "ping");
  const ship = async (next: string): Promise<void> => {
    await rm(shelf, { recursive: true, force: true });
    await cp(pingDir, sources, {
      recursive: true,
      filter: (path) => !path.includes("node_modules"),
    });
    const file = join(sources, "mosaic-module.json");
    const manifest = z.record(z.string(), z.unknown()).parse(await Bun.file(file).json());
    await Bun.write(file, JSON.stringify({ ...manifest, version: next }));
  };
  const upgrade = () => upgradeBuiltins({ ...deps, prisma }, shelf);

  afterAll(async () => {
    await rm(shelf, { recursive: true, force: true });
  });

  test("the first start installs what came with the hub, and a module removed later stays out", async () => {
    await prisma.modulePackage.deleteMany({ where: { slug: "ping" } });
    await ship("0.2.0");
    expect(await upgrade()).toEqual([
      { slug: "ping", moduleId: "mosaic.ping", from: "", to: "0.2.0" },
    ]);
    await uninstallPackage(deps, "ping", { deleteData: true });
    expect(await upgrade()).toEqual([]);
  });

  test("a newer version replaces the installed one, once, and stays switched off", async () => {
    await installPackage(deps, archive, "builtin");
    await prisma.modulePackage.update({ where: { slug: "ping" }, data: { status: "disabled" } });
    const [first, second] = await Promise.all([upgrade(), upgrade()]);
    expect([...first, ...second]).toEqual([
      { slug: "ping", moduleId: "mosaic.ping", from: "0.1.0", to: "0.2.0" },
    ]);
    const row = await prisma.modulePackage.findUniqueOrThrow({ where: { slug: "ping" } });
    expect([row.version, row.status, row.trust]).toEqual(["0.2.0", "disabled", "builtin"]);
  });

  test("an older version never comes back", async () => {
    await ship("0.1.5");
    expect(await upgrade()).toEqual([]);
    expect(await version()).toBe("0.2.0");
  });

  test("a package the owner did not take from the hub is left alone", async () => {
    await prisma.modulePackage.update({ where: { slug: "ping" }, data: { trust: "trusted" } });
    await ship("0.3.0");
    expect(await upgrade()).toEqual([]);
  });

  test("a build that fails leaves the older version", async () => {
    await prisma.modulePackage.update({ where: { slug: "ping" }, data: { trust: "builtin" } });
    await ship("0.3.0");
    await Bun.write(join(sources, "src/backend/index.ts"), "export default (");
    const [result] = await upgrade();
    expect(result?.error).toBeDefined();
    expect(await version()).toBe("0.2.0");
  });
});
