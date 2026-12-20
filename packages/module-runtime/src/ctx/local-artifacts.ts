import type { ModuleCtx } from "@mosaic/sdk";
import { requireBoundUser } from "../user-binding.ts";
import type { ArtifactsSink, CtxOptions } from "./options.ts";

/** `ctx.artifacts` of a module that runs in the core, over the library of this process */
export function localArtifacts(options: CtxOptions): ModuleCtx["artifacts"] {
  const libraryOf = (): ArtifactsSink => {
    if (!options.artifactLibrary) {
      throw new Error(`${options.slug}: artifacts are not available in this process`);
    }
    if (!options.artifacts) throw new Error(`${options.slug} has no permissions.artifacts`);
    return options.artifactLibrary;
  };
  const forUser = (userId: string): ArtifactsSink => {
    requireBoundUser(options.slug, userId);
    return libraryOf();
  };
  return {
    create: async (input) => forUser(input.userId).create(options.slug, input),
    update: async (userId, id, change) => forUser(userId).update(options.slug, userId, id, change),
    get: async (userId, id) => forUser(userId).get(options.slug, userId, id),
    list: async (userId, filters) => forUser(userId).list(options.slug, userId, filters),
  };
}
