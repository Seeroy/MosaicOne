import type { ModulePackageReview } from "@mosaic/api-client";
import semver from "semver";

interface Candidate {
  key: string;
  review: Pick<ModulePackageReview, "moduleId" | "version" | "sha256">;
}

interface Selection {
  /** one file for each module: the newest, the first of equal versions */
  picked: ReadonlySet<string>;
  /** the same bytes as an earlier file, there is nothing to choose */
  duplicates: ReadonlySet<string>;
}

function selectVersions(candidates: readonly Candidate[]): Selection {
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  const newest = new Map<string, Candidate>();
  for (const candidate of candidates) {
    const { moduleId, version, sha256 } = candidate.review;
    if (seen.has(sha256)) {
      duplicates.add(candidate.key);
      continue;
    }
    seen.add(sha256);
    const held = newest.get(moduleId);
    if (!held || semver.gt(version, held.review.version)) newest.set(moduleId, candidate);
  }
  return { picked: new Set([...newest.values()].map((candidate) => candidate.key)), duplicates };
}

export type Change = "new" | "update" | "same" | "older";

export function changeOf(
  review: Pick<ModulePackageReview, "version" | "installedVersion">,
): Change {
  if (review.installedVersion === null) return "new";
  const order = semver.compare(review.version, review.installedVersion);
  return order > 0 ? "update" : order < 0 ? "older" : "same";
}

/** Which files go in after a reading: earlier ticks stay, and a module never gets a second file */
export function includedAfterReading(
  candidates: readonly Candidate[],
  kept: ReadonlyMap<string, boolean>,
  /** modules this batch has already installed */
  settled: ReadonlySet<string>,
): { included: ReadonlySet<string>; duplicates: ReadonlySet<string> } {
  const { picked, duplicates } = selectVersions(candidates);
  const included = new Set<string>();
  const taken = new Set(settled);
  for (const candidate of candidates) {
    if (kept.has(candidate.key)) taken.add(candidate.review.moduleId);
    if (kept.get(candidate.key) === true) included.add(candidate.key);
  }
  for (const candidate of candidates) {
    if (picked.has(candidate.key) && !taken.has(candidate.review.moduleId)) {
      included.add(candidate.key);
    }
  }
  return { included, duplicates };
}
