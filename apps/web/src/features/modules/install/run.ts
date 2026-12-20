/** Installs a batch one package at a time, with the same requests as a single install */

import { giveAll } from "./give-grants.ts";
import type { RunDeps, Step } from "./run-deps.ts";
import { unlocked } from "./unlocked.ts";
import type { Granting, Promotion } from "./model.ts";

export type { RunDeps, Step } from "./run-deps.ts";

/** A failure only takes with it the steps that need the failed one */
export async function runBatch(steps: readonly Step[], deps: RunDeps): Promise<void> {
  const installed = new Set<string>();
  let abandoned = false;
  for (const step of steps) deps.report(step.key, { kind: "waiting" });
  for (const step of steps) {
    if (abandoned || deps.stopped()) {
      deps.report(step.key, { kind: "stopped" });
      continue;
    }
    const lost = step.needs.find((key) => !installed.has(key));
    if (lost !== undefined) {
      const because = steps.find((other) => other.key === lost)?.moduleId ?? lost;
      deps.report(step.key, { kind: "skipped", because });
      continue;
    }
    deps.report(step.key, { kind: "installing" });
    const done = await unlocked(deps, () => deps.install(step.body));
    if (!done.ok) {
      abandoned = done.gaveUp;
      deps.report(step.key, { kind: "failed", problem: done.problem });
      continue;
    }
    installed.add(step.key);
    let module = done.value;
    let promotion: Promotion = { kind: "none" };
    let grants: Granting = { kind: "none" };
    const report = (): void =>
      deps.report(step.key, { kind: "installed", module, promotion, grants });
    const { promote } = step;
    if (promote) {
      promotion = { kind: "promoting" };
      report();
      const trusted = await unlocked(deps, () => deps.trust(done.value.slug, promote));
      if (trusted.ok) {
        module = trusted.value;
        promotion = { kind: trusted.value.confirmation === "telegram" ? "telegram" : "trusted" };
      } else {
        abandoned = trusted.gaveUp;
        promotion = { kind: "failed", problem: trusted.problem };
      }
    }
    // asked from the package as it is now: what it needs depends on the level it ended up with
    if (step.grant && !abandoned) {
      const given = await giveAll(deps, module);
      grants = given.grants;
      abandoned = given.gaveUp;
    }
    report();
  }
}
