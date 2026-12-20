import { createHash } from "node:crypto";
import { ARTIFACT_STORAGE, type ArtifactStorage } from "@mosaic/artifacts";
import { cleanName, type Database, InjectPrisma, runAsSystem } from "@mosaic/core";
import type { User } from "@mosaic/db";
import type { ProfilePhoto, SenderProfile } from "@mosaic/telegram";
import { Inject, Injectable, Logger } from "@nestjs/common";
import { avatarKey, type AvatarMime, isAvatarMime, sniffAvatar } from "./avatar-image.ts";
import { fullName, MAX_NAME, profileChange, RefreshThrottle, syncDue } from "./telegram-profile.ts";

/** Asks Telegram for the photo of a person; null when it could not be asked */
export type PhotoSource = (telegramId: bigint) => Promise<ProfilePhoto | null>;

export interface ProfileView {
  name: string | null;
  firstName: string | null;
  lastName: string | null;
  username: string | null;
  nameEdited: boolean;
  fromTelegram: boolean;
  syncedAt: Date | null;
  avatarHash: string | null;
}

export interface StoredAvatar {
  bytes: Uint8Array;
  mime: AvatarMime;
  hash: string;
}

const hashOf = (bytes: Uint8Array): string =>
  createHash("sha256").update(bytes).digest("hex").slice(0, 16);

/** The name, handle and picture of an account as Telegram gives them, kept fresh at most once a day */
@Injectable()
export class ProfileService {
  private readonly logger = new Logger("Profile");
  // public so a test can let a day pass without waiting for it
  readonly throttle = new RefreshThrottle();

  constructor(
    @InjectPrisma() private readonly prisma: Database,
    @Inject(ARTIFACT_STORAGE) private readonly storage: ArtifactStorage,
  ) {}

  /** Never waits and never throws: the request that noticed the person goes on at once */
  seen(sender: SenderProfile, photo: PhotoSource | null): void {
    if (!this.throttle.due(sender.telegramId.toString())) return;
    this.refresh(sender, photo).catch((error: unknown) => {
      // the message of a probe error is already scrubbed of the token
      this.logger.warn(
        `profile refresh failed: ${error instanceof Error ? error.message : "error"}`,
      );
    });
  }

  async refresh(sender: SenderProfile, photo: PhotoSource | null): Promise<void> {
    const user = await runAsSystem(() =>
      this.prisma.user.findFirst({ where: { telegramId: sender.telegramId, blockedAt: null } }),
    );
    if (!user?.profileFromTelegram || !syncDue(user.profileSyncedAt, new Date())) return;
    // stamped first: a person without a photo or a blocked bot is not asked again before tomorrow
    await runAsSystem(() =>
      this.prisma.user.update({
        where: { id: user.id },
        data: { ...profileChange(user, sender), profileSyncedAt: new Date() },
      }),
    );
    if (photo) await this.takePhoto(user, await photo(sender.telegramId));
  }

  private async takePhoto(user: User, found: ProfilePhoto | null): Promise<void> {
    if (found === null || found.kind === "unusable") return;
    if (found.kind === "none") {
      await this.dropAvatar(user);
      return;
    }
    const mime = sniffAvatar(found.bytes);
    // not a picture we show: what is kept stays
    if (mime === null) return;
    const hash = hashOf(found.bytes);
    if (hash === user.avatarHash) return;
    await this.storage.put(avatarKey(user.id, hash), found.bytes, mime);
    await runAsSystem(() =>
      this.prisma.user.update({
        where: { id: user.id },
        data: { avatarHash: hash, avatarMime: mime },
      }),
    );
    if (user.avatarHash !== null) await this.storage.delete(avatarKey(user.id, user.avatarHash));
  }

  /** the picture is gone from Telegram, or the account is */
  async dropAvatar(user: Pick<User, "id" | "avatarHash">): Promise<void> {
    if (user.avatarHash === null) return;
    await this.storage.delete(avatarKey(user.id, user.avatarHash));
    await runAsSystem(() =>
      this.prisma.user.update({
        where: { id: user.id },
        data: { avatarHash: null, avatarMime: null },
      }),
    );
  }

  async view(userId: string): Promise<ProfileView> {
    const user = await runAsSystem(() =>
      this.prisma.user.findUniqueOrThrow({ where: { id: userId } }),
    );
    return {
      name: user.displayName,
      firstName: user.firstName,
      lastName: user.lastName,
      username: user.username,
      nameEdited: user.nameEdited,
      fromTelegram: user.profileFromTelegram,
      syncedAt: user.profileSyncedAt,
      avatarHash: user.avatarHash,
    };
  }

  /** `name` null returns to the name from Telegram; `fromTelegram` off keeps what is there */
  async change(
    userId: string,
    change: { fromTelegram: boolean; name: string | null },
  ): Promise<ProfileView> {
    const user = await runAsSystem(() =>
      this.prisma.user.findUniqueOrThrow({ where: { id: userId } }),
    );
    const own = cleanName(change.name ?? "", MAX_NAME) || null;
    await runAsSystem(() =>
      this.prisma.user.update({
        where: { id: userId },
        data: {
          profileFromTelegram: change.fromTelegram,
          nameEdited: own !== null,
          displayName: own ?? fullName(user.firstName, user.lastName) ?? user.displayName,
          // switching back on asks Telegram at the next message
          ...(change.fromTelegram && !user.profileFromTelegram && { profileSyncedAt: null }),
        },
      }),
    );
    if (change.fromTelegram && !user.profileFromTelegram) {
      this.throttle.forget(user.telegramId.toString());
    }
    return this.view(userId);
  }

  /** A picture goes to its owner, an administrator and anybody who shares something with them either way */
  async avatarFor(viewerId: string, subjectId: string): Promise<StoredAvatar | null> {
    const subject = await runAsSystem(() =>
      this.prisma.user.findFirst({
        where: { id: subjectId, blockedAt: null },
        select: { id: true, avatarHash: true, avatarMime: true },
      }),
    );
    if (!subject?.avatarHash || !isAvatarMime(subject.avatarMime)) return null;
    if (!(await this.mayLook(viewerId, subjectId))) return null;
    const bytes = await this.storage.get(avatarKey(subject.id, subject.avatarHash));
    return bytes ? { bytes, mime: subject.avatarMime, hash: subject.avatarHash } : null;
  }

  /** the hashes of the pictures the viewer may be shown, by account, for lists of names */
  async visibleAvatars(viewerId: string, ids: readonly string[]): Promise<Map<string, string>> {
    const found = new Map<string, string>();
    if (ids.length === 0) return found;
    const rows = await runAsSystem(() =>
      this.prisma.user.findMany({
        where: { id: { in: [...ids] }, blockedAt: null, avatarHash: { not: null } },
        select: { id: true, avatarHash: true },
      }),
    );
    for (const row of rows) {
      if (row.avatarHash !== null && (await this.mayLook(viewerId, row.id)))
        found.set(row.id, row.avatarHash);
    }
    return found;
  }

  private async mayLook(viewerId: string, subjectId: string): Promise<boolean> {
    if (viewerId === subjectId) return true;
    const viewer = await runAsSystem(() =>
      this.prisma.user.findUnique({ where: { id: viewerId }, select: { role: true } }),
    );
    if (viewer?.role === "administrator") return true;
    const shared = await runAsSystem(() =>
      this.prisma.shareGrant.findFirst({
        // an offer that waits shows nothing of the one who made it
        where: {
          state: "active",
          OR: [
            { ownerId: viewerId, recipientId: subjectId },
            { ownerId: subjectId, recipientId: viewerId },
          ],
        },
        select: { id: true },
      }),
    );
    return shared !== null;
  }
}
