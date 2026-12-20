import { cleanName } from "@mosaic/core";
import type { SenderProfile } from "@mosaic/telegram";

// one look at Telegram a day per account, whatever the activity
export const SYNC_INTERVAL_MS = 24 * 60 * 60_000;
export const MAX_NAME = 120;

export interface StoredProfile {
  displayName: string | null;
  firstName: string | null;
  lastName: string | null;
  username: string | null;
  nameEdited: boolean;
}

export const fullName = (firstName: string | null, lastName: string | null): string | null =>
  cleanName(
    [firstName, lastName]
      .map((part) => cleanName(part ?? "", MAX_NAME))
      .filter((part) => part !== "")
      .join(" "),
    MAX_NAME,
  ) || null;

export interface ProfileChange {
  firstName: string | null;
  lastName: string | null;
  username: string | null;
  /** absent when the person named themselves: that name is theirs */
  displayName?: string | null;
}

/** What Telegram says replaces what the hub knows, except a name the person typed */
export function profileChange(stored: StoredProfile, sender: SenderProfile): ProfileChange {
  const change: ProfileChange = {
    firstName: cleanName(sender.firstName, MAX_NAME) || null,
    lastName: cleanName(sender.lastName ?? "", MAX_NAME) || null,
    username: sender.username,
  };
  if (!stored.nameEdited) change.displayName = fullName(change.firstName, change.lastName);
  return change;
}

export function syncDue(syncedAt: Date | null, now: Date): boolean {
  return syncedAt === null || now.getTime() - syncedAt.getTime() >= SYNC_INTERVAL_MS;
}

/** Remembers, per account, when Telegram was last asked, so busy chats cost no query */
export class RefreshThrottle {
  private readonly last = new Map<string, number>();

  /** true once per interval for a key; the answer is also the mark */
  due(key: string, now = Date.now()): boolean {
    const before = this.last.get(key);
    if (before !== undefined && now - before < SYNC_INTERVAL_MS) return false;
    if (this.last.size > 2_000) this.prune(now);
    this.last.set(key, now);
    return true;
  }

  /** a person who turned the switch on again is asked at their next message */
  forget(key: string): void {
    this.last.delete(key);
  }

  private prune(now: number): void {
    for (const [key, at] of this.last) if (now - at >= SYNC_INTERVAL_MS) this.last.delete(key);
  }
}
