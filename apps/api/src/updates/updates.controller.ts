import { AdminOnly, Endpoint } from "@mosaic/core";
import { catalogEntries, HubReleases, ModuleCatalog } from "@mosaic/instance";
import { ModulePackages } from "@mosaic/module-runtime";
import { Controller, Get } from "@nestjs/common";
import type { z } from "zod";
import { SessionOnly } from "../auth/token-scope.ts";
import { UpdatesSchema } from "./updates.schemas.ts";

@AdminOnly()
@SessionOnly()
@Controller("updates")
export class UpdatesController {
  constructor(
    private readonly releases: HubReleases,
    private readonly catalog: ModuleCatalog,
    private readonly packages: ModulePackages,
  ) {}

  // asked for on every screen, so it leaves out the release notes and the catalog itself
  @Get()
  @Endpoint({
    operationId: "getUpdates",
    summary: "Whether the hub or its packages have newer versions",
    response: UpdatesSchema,
  })
  async updates(): Promise<z.output<typeof UpdatesSchema>> {
    const [{ newer }, { value: index }, installed] = await Promise.all([
      this.releases.read(),
      this.catalog.read(),
      this.packages.list(),
    ]);
    const entries = index ? catalogEntries(index, installed) : [];
    return {
      hub: newer?.version ?? null,
      modules: entries.filter(({ state }) => state === "update").length,
    };
  }
}
