import {
  AppError,
  acceptShare,
  accountLabel,
  mutedSenders,
  muteSender,
  unmuteSender,
  CommonErrors,
  type Database,
  declineShare,
  InjectPrisma,
  leaveShare,
  liveShares,
  offerShare,
  quotable,
  RateLimiter,
  revokeShare,
  runAsSystem,
  setShareAssistant,
  setShareInBrief,
  setShareLevel,
  setShareNotifyOwner,
  type ShareDeps,
} from "@mosaic/core";
import { ModuleManager } from "@mosaic/module-runtime";
import { Injectable } from "@nestjs/common";
import type { z } from "zod";
import { avatarUrl } from "../accounts/avatar-image.ts";
import { ProfileService } from "../accounts/profile.service.ts";
import { ShareCatalog } from "./share-catalog.ts";
import { subjectOf } from "./share-subject.ts";
import type {
  GivenQuerySchema,
  GivenShareSchema,
  OfferBodySchema,
  ReceivedShareSchema,
} from "./sharing.schemas.ts";

type Given = z.output<typeof GivenShareSchema>;
type Received = z.output<typeof ReceivedShareSchema>;

const FALLBACK = { ru: "Общие данные", en: "Shared data" };

/** the steps of sharing for the account that asks; each one writes the audit logs of both sides itself */
@Injectable()
export class SharingService {
  private readonly deps: ShareDeps;
  private readonly catalog: ShareCatalog;

  constructor(
    @InjectPrisma() private readonly prisma: Database,
    modules: ModuleManager,
    limiter: RateLimiter,
    private readonly profiles: ProfileService,
  ) {
    this.catalog = new ShareCatalog(prisma, modules);
    this.deps = {
      prisma,
      limiter,
      subject: (grant) => subjectOf(this.catalog, grant),
    };
  }

  /** every account of the hub that is not blocked, by name: the people one may offer something to */
  async people(
    userId: string,
  ): Promise<Array<{ id: string; name: string; avatar: string | null }>> {
    const users = await runAsSystem(() =>
      this.prisma.user.findMany({
        where: { blockedAt: null, id: { not: userId } },
        select: { id: true, displayName: true, username: true },
        orderBy: { createdAt: "asc" },
      }),
    );
    const pictures = await this.profiles.visibleAvatars(
      userId,
      users.map((user) => user.id),
    );
    return users.map((user) => ({
      id: user.id,
      name: accountLabel(user),
      avatar: avatarUrl(user.id, pictures.get(user.id) ?? null),
    }));
  }

  /** the people whose offers the account does not want to hear */
  async muted(userId: string): Promise<Array<{ id: string; name: string; avatar: string | null }>> {
    const senders = await mutedSenders(this.prisma, userId);
    const pictures = await this.profiles.visibleAvatars(
      userId,
      senders.map((sender) => sender.id),
    );
    return senders.map((sender) => ({
      id: sender.id,
      name: accountLabel(sender),
      avatar: avatarUrl(sender.id, pictures.get(sender.id) ?? null),
    }));
  }

  mute(userId: string, senderId: string): Promise<void> {
    return muteSender(this.prisma, userId, senderId);
  }

  unmute(userId: string, senderId: string): Promise<void> {
    return unmuteSender(this.prisma, userId, senderId);
  }

  /** names of things as their owners call them, asked once per kind and owner */
  private async titles(
    rows: ReadonlyArray<{ ownerId: string; space: string; kind: string; resourceId: string }>,
  ): Promise<Map<string, string>> {
    const groups = new Map<string, { row: (typeof rows)[number]; ids: Set<string> }>();
    for (const row of rows) {
      const key = `${row.ownerId}|${row.space}|${row.kind}`;
      const group = groups.get(key) ?? { row, ids: new Set<string>() };
      group.ids.add(row.resourceId);
      groups.set(key, group);
    }
    const found = new Map<string, string>();
    for (const [key, { row, ids }] of groups) {
      const names = await this.catalog
        .describe(row.space, row.kind, { userId: row.ownerId, ids: [...ids] })
        .catch(() => []);
      for (const name of names) found.set(`${key}|${name.id}`, quotable(name.title));
    }
    return found;
  }

  private async kindTitles(
    userId: string,
  ): Promise<(space: string, kind: string) => { ru: string; en: string }> {
    const kinds = await this.catalog.kinds(userId).catch(() => []);
    return (space, kind) =>
      kinds.find((item) => item.slug === space && item.kind === kind)?.title ?? FALLBACK;
  }

  async given(userId: string, filter: z.output<typeof GivenQuerySchema>): Promise<Given[]> {
    const rows = await this.prisma.shareGrant.findMany({
      where: {
        ownerId: userId,
        ...(filter.space !== undefined && { space: filter.space }),
        ...(filter.kind !== undefined && { kind: filter.kind }),
        ...(filter.resourceId !== undefined && { resourceId: filter.resourceId }),
      },
      include: { recipient: { select: { id: true, displayName: true, username: true } } },
      orderBy: { id: "asc" },
    });
    const titles = await this.titles(rows);
    const kindTitle = await this.kindTitles(userId);
    const pictures = await this.profiles.visibleAvatars(
      userId,
      rows.map((row) => row.recipient.id),
    );
    return rows.map((row) => ({
      id: row.id,
      space: row.space,
      kind: row.kind,
      resourceId: row.resourceId,
      title: titles.get(`${row.ownerId}|${row.space}|${row.kind}|${row.resourceId}`) ?? null,
      kindTitle: kindTitle(row.space, row.kind),
      level: row.level,
      state: row.state,
      assistant: row.assistant,
      notifyOwner: row.notifyOwner,
      createdAt: row.createdAt,
      acceptedAt: row.acceptedAt,
      recipient: {
        id: row.recipient.id,
        name: accountLabel(row.recipient),
        avatar: avatarUrl(row.recipient.id, pictures.get(row.recipient.id) ?? null),
      },
    }));
  }

  async received(userId: string): Promise<Received[]> {
    const rows = await this.prisma.shareGrant.findMany({
      where: { recipientId: userId },
      include: { owner: { select: { id: true, displayName: true, username: true } } },
      orderBy: { id: "asc" },
    });
    const live = new Set((await liveShares(this.prisma, userId)).map((share) => share.grantId));
    const kindTitle = await this.kindTitles(userId);
    // the title of an offer is shown as the notice shows it, trimmed; nothing else of it before it is accepted
    const titles = await this.titles(rows);
    const pictures = await this.profiles.visibleAvatars(
      userId,
      rows.map((row) => row.owner.id),
    );
    return rows.map((row) => ({
      id: row.id,
      space: row.space,
      kind: row.kind,
      resourceId: row.resourceId,
      // the sender's words reach the recipient only once accepted
      title:
        row.state === "offered"
          ? null
          : (titles.get(`${row.ownerId}|${row.space}|${row.kind}|${row.resourceId}`) ?? null),
      kindTitle: kindTitle(row.space, row.kind),
      level: row.level,
      state: row.state,
      assistant: row.assistant,
      createdAt: row.createdAt,
      acceptedAt: row.acceptedAt,
      owner: {
        id: row.owner.id,
        name: accountLabel(row.owner),
        avatar: avatarUrl(row.owner.id, pictures.get(row.owner.id) ?? null),
      },
      inBrief: row.inBrief,
      suspended: row.state === "active" && !live.has(row.id),
    }));
  }

  /** only what the module of the owner names as the owner's own can be offered, and only of a declared kind */
  async offer(userId: string, body: z.output<typeof OfferBodySchema>): Promise<string> {
    const { space, kind, resourceId } = body;
    const declared = (await this.catalog.kinds(userId)).some(
      (item) => item.slug === space && item.kind === kind,
    );
    if (!declared) throw new AppError(CommonErrors.NOT_FOUND);
    const named = await this.catalog
      .describe(space, kind, { userId, ids: [resourceId] })
      .catch(() => []);
    if (!named.some((item) => item.id === resourceId)) throw new AppError(CommonErrors.NOT_FOUND);
    await this.catalog.requireShareable(userId, space, kind, resourceId);
    return offerShare(this.deps, userId, {
      recipientId: body.recipientId,
      space,
      kind,
      resourceId,
      assistant: body.assistant,
      level: body.level,
    });
  }

  accept(userId: string, id: string): Promise<void> {
    return acceptShare(this.deps, userId, id);
  }

  decline(userId: string, id: string): Promise<void> {
    return declineShare(this.deps, userId, id);
  }

  leave(userId: string, id: string): Promise<void> {
    return leaveShare(this.deps, userId, id);
  }

  revoke(userId: string, id: string): Promise<void> {
    return revokeShare(this.deps, userId, id);
  }

  assistant(userId: string, id: string, allowed: boolean): Promise<void> {
    return setShareAssistant(this.deps, userId, id, allowed);
  }

  inBrief(userId: string, id: string, counted: boolean): Promise<void> {
    return setShareInBrief(this.deps, userId, id, counted);
  }

  level(userId: string, id: string, level: "read" | "write"): Promise<void> {
    return setShareLevel(this.deps, userId, id, level);
  }

  notifyOwner(userId: string, id: string, notify: boolean): Promise<void> {
    return setShareNotifyOwner(this.deps, userId, id, notify);
  }
}
