import { Endpoint, Public } from "@mosaic/core";
import { Controller, Get } from "@nestjs/common";
import { z } from "zod";

export const SystemInfoSchema = z
  .object({
    name: z.literal("MosaicOne"),
    /** version of the running api image */
    version: z.string(),
  })
  .meta({ id: "SystemInfo" });

@Public()
@Controller("system")
export class SystemController {
  @Get("info")
  @Endpoint({
    operationId: "getSystemInfo",
    summary: "Name and version of this instance",
    response: SystemInfoSchema,
  })
  info(): z.output<typeof SystemInfoSchema> {
    return { name: "MosaicOne", version: Bun.env["MOSAIC_VERSION"] ?? "dev" };
  }
}
