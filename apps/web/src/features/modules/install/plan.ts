/** The order of a batch and why a package of it cannot go in */

import type { ModulePackageReview } from "@mosaic/api-client";
import semver from "semver";

export type Planned = {
  key: string;
  included: boolean;
} & Pick<ModulePackageReview, "moduleId" | "version" | "coreFits" | "requires">;

export type Block =
  | { kind: "engine" }
  | {
      kind: "missing";
      moduleId: string;
      range: string;
      /** excluded: a fitting file is in the list but left out */
      reason: "absent" | "excluded" | "version";
      /** the version that would be there, null when there is none */
      found: string | null;
    }
  | { kind: "cycle"; modules: string[] }
  | { kind: "dependency"; moduleId: string };

export interface Plan {
  /** keys in the order they have to be installed */
  order: string[];
  blocked: ReadonlyMap<string, Block>;
  /** the packages of the batch a package cannot go in without */
  needs: ReadonlyMap<string, string[]>;
}

interface Edges {
  /** nothing installed would do instead */
  strict: Planned[];
  /** only wanted earlier */
  soft: Planned[];
}

const fits = (version: string, range: string): boolean => semver.satisfies(version, range);

function link(one: Planned, all: readonly Planned[], edges: Edges): Block | null {
  if (!one.coreFits) return { kind: "engine" };
  for (const need of one.requires) {
    const files = all.filter((other) => other !== one && other.moduleId === need.moduleId);
    const coming = files.find((other) => other.included);
    if (coming && fits(coming.version, need.range)) {
      (need.optional || need.satisfied ? edges.soft : edges.strict).push(coming);
      continue;
    }
    if (need.optional || (!coming && need.satisfied)) continue;
    const excluded = !coming && files.some((other) => fits(other.version, need.range));
    const found = coming?.version ?? need.installedVersion;
    return {
      kind: "missing",
      moduleId: need.moduleId,
      range: need.range,
      reason: excluded ? "excluded" : found === null ? "absent" : "version",
      found,
    };
  }
  return null;
}

function reaches(from: Planned, to: Planned, edges: Map<Planned, Edges>): boolean {
  const seen = new Set<Planned>();
  const queue = [...(edges.get(from)?.strict ?? [])];
  for (let next = queue.pop(); next; next = queue.pop()) {
    if (next === to) return true;
    if (seen.has(next)) continue;
    seen.add(next);
    queue.push(...(edges.get(next)?.strict ?? []));
  }
  return false;
}

export function planInstall(packages: readonly Planned[]): Plan {
  const edges = new Map<Planned, Edges>();
  const blocked = new Map<string, Block>();
  const waiting = new Set<Planned>();
  for (const one of packages) {
    if (!one.included) continue;
    const own: Edges = { strict: [], soft: [] };
    edges.set(one, own);
    const block = link(one, packages, own);
    if (block) blocked.set(one.key, block);
    else waiting.add(one);
  }

  const order: Planned[] = [];
  const placed = new Set<Planned>();
  const strictOf = (one: Planned): Planned[] => edges.get(one)?.strict ?? [];
  const spreadBlocks = (): void => {
    for (let changed = true; changed;) {
      changed = false;
      for (const one of waiting) {
        const lost = strictOf(one).find((other) => blocked.has(other.key));
        if (!lost) continue;
        blocked.set(one.key, { kind: "dependency", moduleId: lost.moduleId });
        waiting.delete(one);
        changed = true;
      }
    }
  };

  while (waiting.size > 0) {
    spreadBlocks();
    const ready = [...waiting].filter((one) => strictOf(one).every((other) => placed.has(other)));
    // a loop of optional needs must not hold anything back, so any ready one will do then
    const next =
      ready.find((one) => edges.get(one)?.soft.every((other) => !waiting.has(other))) ?? ready[0];
    if (next) {
      order.push(next);
      placed.add(next);
      waiting.delete(next);
      continue;
    }
    const looped = [...waiting].filter((one) => reaches(one, one, edges));
    if (looped.length === 0) break;
    for (const one of looped) {
      const ring = looped.filter((other) => other === one || reaches(one, other, edges));
      blocked.set(one.key, { kind: "cycle", modules: ring.map((other) => other.moduleId) });
    }
    for (const one of looped) waiting.delete(one);
  }

  return {
    order: order.map((one) => one.key),
    blocked,
    needs: new Map(order.map((one) => [one.key, strictOf(one).map((other) => other.key)])),
  };
}
