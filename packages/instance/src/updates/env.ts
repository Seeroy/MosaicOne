import type { Database } from "@mosaic/core";
import { z } from "zod";
import { HubReleases } from "./hub-releases.ts";
import { ModuleCatalog } from "./module-catalog.ts";
import { remoteFetch } from "./remote.ts";

const DEFAULT_CATALOG_URL = "https://seeroy.github.io/mosaicone-modules/index.json";

/** shared by api and worker */
export const updatesEnvShape = {
  /** `index.json` of a catalog of packages instead of the author's one; `off` hides the catalog */
  MODULE_CATALOG_URL: z.union([z.literal("off"), z.url()]).optional(),
  /** `off`: the hub never asks whether it or its packages have a newer version */
  UPDATE_CHECKS: z.enum(["on", "off"]).optional(),
};

export interface UpdatesEnv {
  MODULE_CATALOG_URL?: string | undefined;
  UPDATE_CHECKS?: "on" | "off" | undefined;
}

export interface Updates {
  catalog: ModuleCatalog;
  releases: HubReleases;
}

/** `warn` is told why an address gave nothing */
export function createUpdates(
  prisma: Database,
  env: UpdatesEnv,
  warn: (message: string) => void,
): Updates {
  const enabled = env.UPDATE_CHECKS !== "off";
  const named = env.MODULE_CATALOG_URL;
  const url = !enabled || named === "off" ? null : (named ?? DEFAULT_CATALOG_URL);
  return {
    catalog: new ModuleCatalog(prisma, url, remoteFetch(named !== undefined), warn),
    releases: new HubReleases(prisma, enabled, remoteFetch(false), warn),
  };
}
