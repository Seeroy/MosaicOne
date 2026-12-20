import { readdir } from "node:fs/promises";
import { join } from "node:path";
import { type Database, recordAudit, runAsSystem } from "@mosaic/core";
import { packModule } from "@mosaic/module-pack";
import { type Manifest, ManifestSchema } from "@mosaic/sdk";
import { type InstallDeps, installPackage } from "./installer.ts";

// one process upgrades at a time; the other one waits and then finds nothing left to do
const LOCK = "mosaic:builtin-upgrade";
// set after the first start, so a module the owner removed later is not put back
const SEEDED = "modules.builtins_seeded";

export interface BuiltinUpgradeDeps extends InstallDeps {
  prisma: InstallDeps["prisma"] & Database;
}

export interface BuiltinUpgrade {
  slug: string;
  moduleId: string;
  /** empty when the module was installed on the first start */
  from: string;
  to: string;
  /** why the older version stayed; absent when the new one is installed */
  error?: string;
}

interface Source {
  dir: string;
  manifest: Manifest;
}

async function readSources(sourceDir: string): Promise<Map<string, Source>> {
  const found = new Map<string, Source>();
  const entries = await readdir(sourceDir, { withFileTypes: true }).catch(() => []);
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    const dir = join(sourceDir, entry.name);
    const file = Bun.file(join(dir, "mosaic-module.json"));
    if (!(await file.exists())) continue;
    const parsed = ManifestSchema.safeParse(await file.json().catch(() => null));
    if (parsed.success) found.set(parsed.data.id, { dir, manifest: parsed.data });
  }
  return found;
}

/** What a module depends on goes first, optional dependencies included: a new caller may need the new export */
function inDependencyOrder(sources: Source[]): Source[] {
  const waiting = new Map(sources.map((source) => [source.manifest.id, source]));
  const ordered: Source[] = [];
  const visit = (source: Source): void => {
    if (!waiting.delete(source.manifest.id)) return;
    const { dependencies, optionalDependencies } = source.manifest;
    for (const id of Object.keys({ ...dependencies, ...optionalDependencies })) {
      const needed = waiting.get(id);
      if (needed) visit(needed);
    }
    ordered.push(source);
  };
  for (const source of sources) visit(source);
  return ordered;
}

async function record(deps: BuiltinUpgradeDeps, upgrade: BuiltinUpgrade): Promise<void> {
  const owners = await runAsSystem(() =>
    deps.prisma.user.findMany({
      where: { role: "administrator", blockedAt: null },
      select: { id: true },
    }),
  );
  for (const { id } of owners) {
    await recordAudit(deps.prisma, {
      userId: id,
      action: upgrade.from === "" ? "module.install" : "module.upgrade",
      category: "module",
      source: "system",
      actor: "system",
      resourceType: "module_package",
      resourceName: upgrade.moduleId,
      changes: [{ field: "version", from: upgrade.from, to: upgrade.to }],
      result: upgrade.error === undefined ? "success" : "failed",
      error: upgrade.error,
    });
  }
}

async function upgradeOne(
  deps: BuiltinUpgradeDeps,
  source: Source,
  from: string,
): Promise<BuiltinUpgrade> {
  const { id: moduleId, slug, version: to } = source.manifest;
  const upgrade = { slug, moduleId, from, to };
  try {
    const { archive } = await packModule(source.dir);
    await installPackage(deps, archive, "builtin");
    return upgrade;
  } catch (error: unknown) {
    return { ...upgrade, error: error instanceof Error ? error.message : String(error) };
  }
}

/** True once: on a hub that has never had a module, before the marker is set */
async function firstStart(deps: BuiltinUpgradeDeps): Promise<boolean> {
  if (await deps.prisma.appSetting.findUnique({ where: { key: SEEDED } })) return false;
  const installed = await deps.prisma.modulePackage.count();
  await deps.prisma.appSetting.create({ data: { key: SEEDED, value: true } });
  return installed === 0;
}

/** never downgrades, installs nothing new after the first start, a switched-off module stays off */
export async function upgradeBuiltins(
  deps: BuiltinUpgradeDeps,
  sourceDir: string,
): Promise<BuiltinUpgrade[]> {
  const client = await deps.admin.connect();
  try {
    await client.query("SELECT pg_advisory_lock(hashtext($1))", [LOCK]);
    try {
      const sources = await readSources(sourceDir);
      const installed = await deps.prisma.modulePackage.findMany({ where: { trust: "builtin" } });
      const versions = new Map(installed.map((row) => [row.moduleId, row.version]));
      const all = await firstStart(deps);
      const newer = [...sources.values()].filter(({ manifest }) => {
        const current = versions.get(manifest.id);
        if (current === undefined) return all;
        return Bun.semver.order(manifest.version, current) > 0;
      });
      const done: BuiltinUpgrade[] = [];
      for (const source of inDependencyOrder(newer)) {
        const upgrade = await upgradeOne(deps, source, versions.get(source.manifest.id) ?? "");
        await record(deps, upgrade);
        done.push(upgrade);
      }
      return done;
    } finally {
      await client.query("SELECT pg_advisory_unlock(hashtext($1))", [LOCK]);
    }
  } finally {
    client.release();
  }
}
