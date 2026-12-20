import {
  AdminOnly,
  AppError,
  Audit,
  CommonErrors,
  type Database,
  Endpoint,
  InjectPrisma,
  parseRights,
  RequestContext,
  runAsSystem,
} from "@mosaic/core";
import type { Invite, User } from "@mosaic/db";
import { readRegistrationMode, writeRegistrationMode } from "@mosaic/instance";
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
import { z } from "zod";
import { SessionOnly } from "../auth/token-scope.ts";
import { idParam } from "../http/params.ts";
import { StepUp } from "../security/step-up.decorator.ts";
import { BotService } from "../telegram/bot.service.ts";
import { avatarUrl } from "./avatar-image.ts";
import { type AccountFigures, readAccountFigures } from "./account-figures.ts";
import {
  CreatedInviteSchema,
  CreateInviteBodySchema,
  InviteListSchema,
  InviteSchema,
  ManagedAccountListSchema,
  ManagedAccountSchema,
  RegistrationBodySchema,
  RegistrationSchema,
} from "./accounts.schemas.ts";
import { AccountBlocking } from "./blocking.service.ts";
import { type AccountConsumption, readAccountUsage } from "./account-usage.ts";
import { inviteState } from "./invite-code.ts";
import { InvitesService } from "./invites.service.ts";

type ManagedUser = User & {
  invite: { label: string } | null;
  rights: { rights: unknown } | null;
};
type AccountView = z.output<typeof ManagedAccountSchema>;

const nameOf = (user: User): string => user.displayName ?? user.telegramId.toString();

const accountView = (
  user: ManagedUser,
  figures: AccountFigures,
  consumption: AccountConsumption,
): AccountView => ({
  id: user.id,
  telegramId: user.telegramId.toString(),
  name: user.displayName,
  username: user.username,
  avatar: avatarUrl(user.id, user.avatarHash),
  role: user.role,
  since: user.createdAt,
  blockedAt: user.blockedAt,
  you: user.id === RequestContext.userId(),
  invitedAs: user.invite?.label ?? null,
  rights: user.role === "administrator" ? null : parseRights(user.rights?.rights),
  ...consumption,
  ...figures,
});

const inviteView = (invite: Invite): z.output<typeof InviteSchema> => ({
  id: invite.id,
  label: invite.label,
  profileName: invite.profileName,
  prefix: invite.prefix,
  maxUses: invite.maxUses,
  uses: invite.uses,
  state: inviteState(invite, new Date()),
  expiresAt: invite.expiresAt,
  createdAt: invite.createdAt,
});

/** The people of the installation: who may come, who is in, who is blocked (ADR-0076) */
@SessionOnly()
@AdminOnly()
@Controller("accounts")
export class AccountsController {
  constructor(
    @InjectPrisma() private readonly prisma: Database,
    private readonly invites: InvitesService,
    private readonly blocking: AccountBlocking,
    private readonly bot: BotService,
  ) {}

  @Get()
  @Endpoint({
    operationId: "listAccounts",
    summary: "Every account with its spending, amounts and error codes, never its content",
    response: ManagedAccountListSchema,
  })
  async list(): Promise<z.output<typeof ManagedAccountListSchema>> {
    const users = await this.read();
    const figures = await readAccountFigures(this.prisma);
    const items = users.map(async (user) =>
      accountView(user, figures(user.id), await readAccountUsage(this.prisma, user.id)),
    );
    return { items: await Promise.all(items) };
  }

  @Get("registration")
  @Endpoint({
    operationId: "getRegistration",
    summary: "Who may make an account",
    response: RegistrationSchema,
  })
  async registration(): Promise<z.output<typeof RegistrationSchema>> {
    return {
      mode: await readRegistrationMode(this.prisma),
      bot: (await this.bot.identity()) !== null,
    };
  }

  @Put("registration")
  @StepUp()
  @Audit({ action: "account.registration", category: "account", resourceType: "registration" })
  @Endpoint({
    operationId: "setRegistration",
    summary: "Close registration or open it to invitations",
    response: RegistrationSchema,
  })
  async setRegistration(
    @Body({ schema: RegistrationBodySchema }) body: z.output<typeof RegistrationBodySchema>,
  ): Promise<z.output<typeof RegistrationSchema>> {
    const before = await readRegistrationMode(this.prisma);
    await writeRegistrationMode(this.prisma, body.mode);
    RequestContext.auditNote({ changes: [{ field: "mode", from: before, to: body.mode }] });
    return this.registration();
  }

  @Get("invites")
  @Endpoint({
    operationId: "listInvites",
    summary: "The latest invitations",
    response: InviteListSchema,
  })
  async listInvites(): Promise<z.output<typeof InviteListSchema>> {
    return { items: (await this.invites.list()).map(inviteView) };
  }

  @Post("invites")
  @StepUp()
  @Audit({ action: "account.invite.create", category: "account", resourceType: "invite" })
  @Endpoint({
    operationId: "createInvite",
    summary: "Make an invitation; its links are in this answer only",
    response: CreatedInviteSchema,
    status: HttpStatus.CREATED,
  })
  async createInvite(
    @Body({ schema: CreateInviteBodySchema }) body: z.output<typeof CreateInviteBodySchema>,
  ): Promise<z.output<typeof CreatedInviteSchema>> {
    const made = await this.invites.create(RequestContext.userId(), body);
    RequestContext.auditNote({ resourceId: made.invite.id, resourceName: made.invite.label });
    return { ...made, invite: inviteView(made.invite) };
  }

  @Delete("invites/:id")
  @HttpCode(HttpStatus.NO_CONTENT)
  @Audit({ action: "account.invite.revoke", category: "account", resourceType: "invite" })
  @Endpoint({
    operationId: "revokeInvite",
    summary: "Stop an invitation from bringing anybody else",
    status: HttpStatus.NO_CONTENT,
  })
  async revokeInvite(@Param("id", { schema: idParam }) id: string): Promise<void> {
    const revoked = await this.invites.revoke(id);
    RequestContext.auditNote({ resourceName: revoked.label });
  }

  @Post(":id/block")
  @HttpCode(HttpStatus.OK)
  @StepUp()
  @Audit({ action: "account.block", category: "account", resourceType: "account" })
  @Endpoint({
    operationId: "blockAccount",
    summary: "Take away every way in and stop what runs; the data stays",
    response: ManagedAccountSchema,
    status: HttpStatus.OK,
  })
  async block(@Param("id", { schema: idParam }) id: string): Promise<AccountView> {
    const { user, ended } = await this.blocking.block(id);
    RequestContext.auditNote({
      resourceName: nameOf(user),
      details: ended,
      target: { userId: user.id, name: nameOf(user) },
    });
    return this.one(user.id);
  }

  @Post(":id/unblock")
  @HttpCode(HttpStatus.OK)
  @StepUp()
  @Audit({ action: "account.unblock", category: "account", resourceType: "account" })
  @Endpoint({
    operationId: "unblockAccount",
    summary: "Let a blocked account sign in again",
    response: ManagedAccountSchema,
    status: HttpStatus.OK,
  })
  async unblock(@Param("id", { schema: idParam }) id: string): Promise<AccountView> {
    const user = await this.blocking.unblock(id);
    RequestContext.auditNote({
      resourceName: nameOf(user),
      target: { userId: user.id, name: nameOf(user) },
    });
    return this.one(user.id);
  }

  private read(id?: string): Promise<ManagedUser[]> {
    return runAsSystem(() =>
      this.prisma.user.findMany({
        ...(id !== undefined && { where: { id } }),
        include: { invite: { select: { label: true } }, rights: { select: { rights: true } } },
        orderBy: { createdAt: "asc" },
      }),
    );
  }

  private async one(id: string): Promise<AccountView> {
    const [user] = await this.read(id);
    if (!user) throw new AppError(CommonErrors.NOT_FOUND);
    const figures = await readAccountFigures(this.prisma);
    return accountView(user, figures(id), await readAccountUsage(this.prisma, id));
  }
}
