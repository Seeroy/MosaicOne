import type { Locale } from "@mosaic/i18n";
import type { BotConfig, Context } from "grammy";
import type { BotLinks } from "../links.ts";
import type {
  ApprovalPort,
  InstallApprovalPort,
  DirectoryPort,
  JoinPort,
  LoginPort,
  Refusal,
  UpdateGuard,
} from "../ports/access.ts";
import type { AskPort } from "../ports/asks.ts";
import type { BackgroundPort } from "../ports/background.ts";
import type { CalendarPort } from "../ports/calendar.ts";
import type { CapturePort } from "../ports/capture.ts";
import type { ChatPort } from "../ports/chat.ts";
import type { DraftPort } from "../ports/drafts.ts";
import type { ForwardPort } from "../ports/forwards.ts";
import type { MemoryPort } from "../ports/memory.ts";
import type {
  ModuleCommandPort,
  NotificationActionPort,
  SnoozePort,
} from "../ports/notifications.ts";

export interface BotOptions extends BotLinks {
  token: string;
  locale?: Locale;
  directory: DirectoryPort;
  login: LoginPort;
  /** invitations; without it the bot is silent to everyone it does not know */
  join?: JoinPort;
  /** the agent as a chat; without it the bot only signs people in */
  chat?: ChatPort;
  snooze?: SnoozePort;
  /** the buttons modules put under their notifications */
  notificationActions?: NotificationActionPort;
  /** the questions the agent asks by itself: their buttons and the replies to them */
  asks?: AskPort;
  /** commands modules registered */
  moduleCommands?: ModuleCommandPort;
  /** what /cal shows */
  calendar?: CalendarPort;
  /** what /memory shows */
  memory?: MemoryPort;
  /** saving without a model: /note, /task, /remind and the offer under a text no model reads */
  capture?: CapturePort;
  /** the choice under messages forwarded without a comment; without it they go to the agent */
  forwards?: ForwardPort;
  /** the buttons under a draft of a module */
  drafts?: DraftPort;
  /** the buttons under the message of a background task */
  background?: BackgroundPort;
  /** the second confirmation of actions started on the web */
  approvals?: ApprovalPort;
  /** the administrator's answer to a package installed from elsewhere */
  installApprovals?: InstallApprovalPort;
  /** drops an update Telegram delivered twice */
  updates?: UpdateGuard;
  log?: (message: string) => void;
  /** a handler threw: the owner has been told, the api records it for the settings screen */
  onError?: (error: unknown) => void;
  /** the code and values of an error that is a refusal to the account, null for a fault */
  refusalOf?: (error: unknown) => Refusal | null;
  /** the owner pressed Start */
  started?: () => Promise<void>;
  /** how often a reply that is being written is edited; shortened by tests */
  editIntervalMs?: number;
  /** a fake Bot API in tests */
  apiRoot?: string;
  /** skips the getMe call on start */
  botInfo?: NonNullable<BotConfig<Context>["botInfo"]>;
}
