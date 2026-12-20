import { type Database, runAsSystem } from "@mosaic/core";
import type { ModuleContribution } from "../contributions.ts";
import { entityPath } from "../contributions.ts";
import type { ModuleCaller } from "../gateway-services.ts";
import type { ModuleInstance } from "../instance.ts";
import { PermissionDenied } from "../permission-denied.ts";
import { admit, type ModuleAccess } from "./access.ts";

/** the caller's grants were checked by its gateway, the callee's `exports` are checked here */
export function moduleCaller(
  contributions: ReadonlyMap<string, ModuleContribution>,
  instances: ReadonlyMap<string, ModuleInstance>,
  prisma: Pick<Database, "user">,
  access: ModuleAccess,
): ModuleCaller {
  return {
    call: async ({ caller, moduleId, fn, args, userId }) => {
      const target = [...contributions.values()].find(
        (contribution) => contribution.id === moduleId,
      );
      const instance = target ? instances.get(target.slug) : undefined;
      if (!target || !instance) throw new Error(`Module ${moduleId} is not active`);
      if (!target.exports.includes(fn)) {
        throw new PermissionDenied(`${moduleId} does not export ${fn}`);
      }
      await admit(access, userId, target.slug);
      const owner = await runAsSystem(() =>
        prisma.user.findUniqueOrThrow({
          where: { id: userId },
          select: { timezone: true, language: true },
        }),
      );
      return instance.callExport(fn, args, {
        userId,
        caller: caller.id,
        timeZone: owner.timezone,
        locale: owner.language,
      });
    },
    link: (ref) => entityPath(contributions.values(), ref),
  };
}
