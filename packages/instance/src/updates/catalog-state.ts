import type { CatalogIndex, CatalogModule } from "@mosaic/module-pack/catalog";
import { CORE_VERSION } from "@mosaic/module-runtime";

/** `incompatible`: what the catalog has is newer than the installed one and needs another hub */
type CatalogState = "new" | "current" | "update" | "incompatible";

export interface CatalogEntry {
  module: CatalogModule;
  installedVersion: string | null;
  state: CatalogState;
}

export interface InstalledVersion {
  moduleId: string;
  version: string;
}

function stateOf(module: CatalogModule, installed: string | null, core: string): CatalogState {
  if (installed !== null && Bun.semver.order(module.version, installed) <= 0) return "current";
  if (!Bun.semver.satisfies(core, module.engine)) return "incompatible";
  return installed === null ? "new" : "update";
}

/** The catalog held against what is installed */
export function catalogEntries(
  index: CatalogIndex,
  installed: readonly InstalledVersion[],
  core: string = CORE_VERSION,
): CatalogEntry[] {
  const versions = new Map(installed.map(({ moduleId, version }) => [moduleId, version]));
  return index.modules.map((module) => {
    const installedVersion = versions.get(module.moduleId) ?? null;
    return { module, installedVersion, state: stateOf(module, installedVersion, core) };
  });
}

/** Installed packages the catalog has pulled, with the reason */
export function pulledModules(
  index: CatalogIndex,
  installed: readonly InstalledVersion[],
): CatalogIndex["blocked"] {
  const here = new Set(installed.map(({ moduleId }) => moduleId));
  return index.blocked.filter(({ moduleId }) => here.has(moduleId));
}
