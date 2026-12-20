import type { ManagedAccount } from "@mosaic/api-client";

/** What Telegram called the person, else their handle; the number alone when neither is known */
export const accountName = (account: ManagedAccount): string =>
  account.name ?? (account.username === null ? `ID ${account.telegramId}` : `@${account.username}`);
