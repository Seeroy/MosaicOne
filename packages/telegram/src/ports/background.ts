export type BackgroundAction = "pause" | "resume" | "stop";

/** A background task as its one message shows it */
export interface BackgroundCard {
  taskId: string;
  title: string;
  /** state, progress and spend, already worded for the owner */
  body: string;
  buttons: readonly BackgroundAction[];
  /** the screen of the chat the task reports into */
  path: string;
}

export interface BackgroundPort {
  /** null when the sender has no such task; `telegramId` comes from the verified update */
  control(
    telegramId: bigint,
    taskId: string,
    action: BackgroundAction,
  ): Promise<BackgroundCard | null>;
}
