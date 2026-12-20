import {
  AdminOnly,
  Audit,
  DEFAULT_RIGHTS,
  diffChanges,
  Endpoint,
  parseRights,
  RequestContext,
} from "@mosaic/core";
import type { RightsProfile } from "@mosaic/db";
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  Put,
} from "@nestjs/common";
import type { z } from "zod";
import { SessionOnly } from "../auth/token-scope.ts";
import { idParam } from "../http/params.ts";
import { StepUp } from "../security/step-up.decorator.ts";
import { BotService } from "../telegram/bot.service.ts";
import { AccountRightsService } from "./account-rights.service.ts";
import {
  AccountRightsBodySchema,
  RightsProfileBodySchema,
  RightsProfileListSchema,
  RightsProfileSchema,
} from "./rights.schemas.ts";

const profileView = (row: RightsProfile): z.output<typeof RightsProfileSchema> => ({
  id: row.id,
  name: row.name,
  rights: parseRights(row.rights),
});

/** What the accounts of the installation may do (ADR-0077) */
@SessionOnly()
@AdminOnly()
@Controller("accounts")
export class RightsController {
  constructor(
    private readonly rights: AccountRightsService,
    private readonly bot: BotService,
  ) {}

  @Get("profiles")
  @Endpoint({
    operationId: "listRightsProfiles",
    summary: "The named sets of rights an invitation can be made with",
    response: RightsProfileListSchema,
  })
  async list(): Promise<z.output<typeof RightsProfileListSchema>> {
    return { items: (await this.rights.profiles()).map(profileView), standard: DEFAULT_RIGHTS };
  }

  @Post("profiles")
  @StepUp()
  @Audit({ action: "account.profile.create", category: "account", resourceType: "rights_profile" })
  @Endpoint({
    operationId: "createRightsProfile",
    summary: "Keep a set of rights under a name",
    response: RightsProfileSchema,
    status: HttpStatus.CREATED,
  })
  async create(
    @Body({ schema: RightsProfileBodySchema }) body: z.output<typeof RightsProfileBodySchema>,
  ): Promise<z.output<typeof RightsProfileSchema>> {
    const made = await this.rights.createProfile(RequestContext.userId(), body.name, body.rights);
    RequestContext.auditNote({ resourceId: made.id, resourceName: made.name });
    return profileView(made);
  }

  @Put("profiles/:id")
  @StepUp()
  @Audit({ action: "account.profile.update", category: "account", resourceType: "rights_profile" })
  @Endpoint({
    operationId: "updateRightsProfile",
    summary: "Change a profile; accounts and invitations made with it keep what they have",
    response: RightsProfileSchema,
  })
  async update(
    @Param("id", { schema: idParam }) id: string,
    @Body({ schema: RightsProfileBodySchema }) body: z.output<typeof RightsProfileBodySchema>,
  ): Promise<z.output<typeof RightsProfileSchema>> {
    const saved = await this.rights.changeProfile(id, body.name, body.rights);
    RequestContext.auditNote({ resourceName: saved.name });
    return profileView(saved);
  }

  @Delete("profiles/:id")
  @HttpCode(HttpStatus.NO_CONTENT)
  @Audit({ action: "account.profile.delete", category: "account", resourceType: "rights_profile" })
  @Endpoint({
    operationId: "deleteRightsProfile",
    summary: "Forget a profile",
    status: HttpStatus.NO_CONTENT,
  })
  async remove(@Param("id", { schema: idParam }) id: string): Promise<void> {
    const removed = await this.rights.removeProfile(id);
    RequestContext.auditNote({ resourceName: removed.name });
  }

  @Put(":id/rights")
  @HttpCode(HttpStatus.NO_CONTENT)
  @StepUp()
  @Audit({ action: "account.rights.update", category: "account", resourceType: "account" })
  @Endpoint({
    operationId: "setAccountRights",
    summary: "Say what an account may do; it holds from its next request on",
    status: HttpStatus.NO_CONTENT,
  })
  async assign(
    @Param("id", { schema: idParam }) id: string,
    @Body({ schema: AccountRightsBodySchema }) body: z.output<typeof AccountRightsBodySchema>,
  ): Promise<void> {
    const { user, before, after } = await this.rights.assign(id, body.rights);
    RequestContext.auditNote({
      resourceName: user.displayName ?? user.telegramId.toString(),
      changes: diffChanges({ ...before }, { ...after }),
      target: { userId: user.id, name: user.displayName ?? user.telegramId.toString() },
    });
    await this.bot.refreshCommands(id);
  }
}
