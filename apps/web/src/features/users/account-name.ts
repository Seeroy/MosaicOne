import type { ManagedAccount } from "@mosaic/api-client";

/** What Telegram called the person, else their handle; the number alone when neither is known */
export const accountName = (account: ManagedAccount): string =>
  account.name ?? (account.username === null ? `ID ${account.telegramId}` : `@${account.username}`);

/** The word the server asks to be typed before it deletes the account: it must match `accountName` in @mosaic/core */
export const deleteWord = (account: ManagedAccount): string =>
  account.name || (account.username ? `@${account.username}` : `#${account.id.slice(-4)}`);
