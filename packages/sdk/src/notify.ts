import type { JsonObject } from "./common.ts";
import type { PointedRef } from "./ref.ts";

/** `tool` runs a tool of the sending module as the owner under the write policy, `navigate` opens a screen */
export type NotifyAction =
  | { label: string; tool: string; input?: JsonObject | undefined }
  | { label: string; navigate: string };

export interface NotifyRequest {
  userId: string;
  title: string;
  body?: string | undefined;
  /** the entity the notification is about, opaque to the core */
  ref?: PointedRef | undefined;
  /** sending the same key rewrites the notification and edits its Telegram message, for things like a timer */
  key?: string | undefined;
  /** at most four buttons */
  actions?: readonly NotifyAction[] | undefined;
  /** passes quiet hours and a hold; needs `permissions.notifyUrgent` */
  urgent?: boolean | undefined;
}
