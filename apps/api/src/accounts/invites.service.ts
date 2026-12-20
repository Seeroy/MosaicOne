import {
  AppError,
  CommonErrors,
  type Database,
  hashToken,
  InjectPrisma,
  parseRights,
  runAsSystem,
} from "@mosaic/core";
import { readRegistrationMode } from "@mosaic/instance";
import type { Invite } from "@mosaic/db";
import { botStartLink, JOIN_PAYLOAD, miniAppStartLink, newLinkCode } from "@mosaic/telegram";
import { Injectable } from "@nestjs/common";
import { BotService } from "../telegram/bot.service.ts";
import { TelegramErrors } from "../telegram/telegram.errors.ts";
import { AccountRightsService } from "./account-rights.service.ts";
import { AccountErrors } from "./accounts.errors.ts";
import { INVITE_PREFIX_LENGTH } from "./invite-code.ts";

const DAY_MS = 24 * 60 * 60 * 1000;
const LISTED = 50;

export interface NewInvite {
  label: string;
  maxUses: number;
  expiresInDays: number;
  profileId: string | null;
}

export interface MadeInvite {
  invite: Invite;
  /** both carry the code, which is not kept and cannot be shown again */
  botLink: string;
  miniAppLink: string | null;
}

@Injectable()
export class InvitesService {
  constructor(
    @InjectPrisma() private readonly prisma: Database,
    private readonly bot: BotService,
    private readonly rights: AccountRightsService,
  ) {}

  /** of every administrator, the newest first */
  list(): Promise<Invite[]> {
    return runAsSystem(() =>
      this.prisma.invite.findMany({ orderBy: { createdAt: "desc" }, take: LISTED }),
    );
  }

  async create(userId: string, input: NewInvite): Promise<MadeInvite> {
    if ((await readRegistrationMode(this.prisma)) === "closed")
      throw new AppError(AccountErrors.REGISTRATION_CLOSED);
    const bot = await this.bot.identity();
    if (!bot) throw new AppError(TelegramErrors.TELEGRAM_BOT_OFF);
    const profile = input.profileId === null ? null : await this.rights.profile(input.profileId);
    const code = newLinkCode();
    const invite = await this.prisma.invite.create({
      data: {
        userId,
        label: input.label,
        // copied now: what was offered with a link does not change under it
        rights: parseRights(profile?.rights),
        profileName: profile?.name ?? null,
        prefix: code.slice(0, INVITE_PREFIX_LENGTH),
        codeHash: hashToken(code),
        maxUses: input.maxUses,
        expiresAt: new Date(Date.now() + input.expiresInDays * DAY_MS),
      },
    });
    const payload = `${JOIN_PAYLOAD}${code}`;
    const miniApp = bot.mainMiniApp && (await this.bot.miniAppUrl()) !== null;
    return {
      invite,
      botLink: botStartLink(bot.username, payload),
      miniAppLink: miniApp ? miniAppStartLink(bot.username, payload) : null,
    };
  }

  /** accounts it has already brought stay */
  async revoke(id: string): Promise<Invite> {
    const [revoked] = await runAsSystem(() =>
      this.prisma.invite.updateManyAndReturn({
        where: { id, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    );
    if (!revoked) throw new AppError(CommonErrors.NOT_FOUND);
    return revoked;
  }
}
