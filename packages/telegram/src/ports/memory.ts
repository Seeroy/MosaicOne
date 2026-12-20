export interface MemoryOverview {
  /** the zone the times are shown in */
  timeZone: string;
  files: ReadonlyArray<{ path: string; size: number; alwaysInContext: boolean }>;
  /** newest first */
  changes: ReadonlyArray<{
    path: string;
    author: "agent" | "module" | "owner" | "restore";
    removed: boolean;
    createdAt: Date;
  }>;
}

export interface MemoryPort {
  /** `telegramId` comes from the verified Telegram update; null when nobody owns it */
  overview(telegramId: bigint): Promise<MemoryOverview | null>;
}
