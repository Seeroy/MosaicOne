import type { ModulePackage } from "@mosaic/api-client";
import type { Granting } from "./model.ts";
import type { RunDeps } from "./run-deps.ts";
import { unlocked } from "./unlocked.ts";

/** Gives one by one what the package still lacks, the first refusal ends it */
export async function giveAll(
  deps: RunDeps,
  module: ModulePackage,
): Promise<{ grants: Granting; gaveUp: boolean }> {
  const lacking = module.grants.filter((grant) => grant.grantedAt === null);
  for (const grant of lacking) {
    const given = await unlocked(deps, () => deps.grant(module.slug, grant.id));
    if (!given.ok) {
      return { grants: { kind: "failed", problem: given.problem }, gaveUp: given.gaveUp };
    }
  }
  return { grants: { kind: lacking.length > 0 ? "given" : "none" }, gaveUp: false };
}
