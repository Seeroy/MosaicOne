import { type Database, Endpoint, InjectPrisma, readRights, RequestContext } from "@mosaic/core";
import { Controller, Get } from "@nestjs/common";
import type { z } from "zod";
import { SessionOnly } from "../auth/token-scope.ts";
import { readAccountUsage } from "./account-usage.ts";
import { MyRightsSchema } from "./rights.schemas.ts";

@SessionOnly()
@Controller("account/rights")
export class MyRightsController {
  constructor(@InjectPrisma() private readonly prisma: Database) {}

  @Get()
  @Endpoint({
    operationId: "getMyRights",
    summary: "What the account that asks may do",
    response: MyRightsSchema,
  })
  async mine(): Promise<z.output<typeof MyRightsSchema>> {
    const userId = RequestContext.userId();
    const { administrator, ...rights } = await readRights(this.prisma, userId);
    return { administrator, rights, ...(await readAccountUsage(this.prisma, userId)) };
  }
}
