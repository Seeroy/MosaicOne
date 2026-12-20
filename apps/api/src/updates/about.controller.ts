import { Audit, Endpoint } from "@mosaic/core";
import { HUB_REPOSITORY, HubReleases, type HubUpdates } from "@mosaic/instance";
import { CORE_VERSION } from "@mosaic/module-runtime";
import { Controller, Get, HttpCode, HttpStatus, Post } from "@nestjs/common";
import { SessionOnly } from "../auth/token-scope.ts";
import { type About, AboutSchema } from "./about.schemas.ts";

@SessionOnly()
@Controller("about")
export class AboutController {
  constructor(private readonly releases: HubReleases) {}

  private view({ releases, newer, checkedAt, failed }: HubUpdates): About {
    const state = !this.releases.enabled
      ? "off"
      : newer
        ? "available"
        : failed
          ? "unknown"
          : "current";
    return {
      version: CORE_VERSION,
      repository: HUB_REPOSITORY,
      update: { state, latest: newer, checkedAt },
      releases,
    };
  }

  @Get()
  @Endpoint({
    operationId: "getAbout",
    summary: "The version of the hub, the published ones and whether one of them is newer",
    response: AboutSchema,
  })
  async about(): Promise<About> {
    return this.view(await this.releases.read());
  }

  // only what GitHub answered is written, for everyone alike
  @Audit({ skip: true })
  @Post("check")
  @HttpCode(HttpStatus.OK)
  @Endpoint({
    operationId: "checkHubUpdate",
    summary: "Ask for a newer version of the hub now",
    response: AboutSchema,
    status: HttpStatus.OK,
  })
  async check(): Promise<About> {
    return this.view(await this.releases.read("again"));
  }
}
