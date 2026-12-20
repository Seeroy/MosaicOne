import type { Locale } from "@mosaic/i18n";

/** The bot knows nothing about the database: the api hands it these ports */
export interface Stranger {
  telegramId: bigint;
  username: string | null;
  name: string;
}

/** why an account may not do something now, as the error catalog names it */
export interface Refusal {
  code: string;
  params: Record<string, string | number>;
}

export interface Throttled {
  limit: number;
  retryAfterSeconds: number;
  /** the first refusal of this window, the only one that is answered */
  first: boolean;
}

/** How Telegram names a known sender on an update, the source of the name and handle of the account */
export interface SenderProfile {
  telegramId: bigint;
  firstName: string;
  lastName: string | null;
  username: string | null;
}

export interface DirectoryPort {
  /** counts an update against the account; null while it is within its messages a minute */
  admit?(telegramId: bigint): Promise<Throttled | null>;
  /** the bot answers only users present in `user`, everyone else gets silence */
  isKnownUser(telegramId: bigint): Promise<boolean>;
  /** somebody else wrote to the bot; the owner sees who tried, never what was written */
  noteStranger?(stranger: Stranger): Promise<void>;
  /** the owner blocked the bot or let it write again, as Telegram reports it */
  reach?(telegramId: bigint, blocked: boolean): Promise<void>;
  /** a known sender was active; the api decides whether it is time to refresh the profile and never makes the update wait */
  seen?(profile: SenderProfile): void;
  /** the language of the profile; without it the bot speaks the language it was built with */
  localeOf?(telegramId: bigint): Promise<Locale>;
}

/** what came of opening the link of a sign-in page */
export type LoginOpened =
  | { kind: "opened"; challengeId: string; ip: string | null; userAgent: string | null }
  | { kind: "expired" }
  | { kind: "limited" };

/** what came of a code typed to the bot */
export type LoginAnswer =
  | { kind: "confirmed" }
  | { kind: "wrong"; left: number }
  /** too many wrong codes, the request is over */
  | { kind: "denied" }
  | { kind: "expired" };

/** `telegramId` comes from the verified Telegram update, never from a link or callback data */
export interface LoginPort {
  /** binds the request of the page to the sender, who then has to type its code */
  open(telegramId: bigint, link: string): Promise<LoginOpened>;
  /** null: no page waits for a code from this person, so the message means something else */
  answer(telegramId: bigint, code: string): Promise<LoginAnswer | null>;
  decline(telegramId: bigint, challengeId: string): Promise<"ok" | "expired">;
}

/** Somebody without an account, as the signed Telegram update names them */
export interface Newcomer {
  telegramId: bigint;
  username: string | null;
  name: string;
  language: Locale;
}

/** `silent`: say nothing, as to any stranger; `dead`: the invitation no longer works */
export type JoinOffer = "offer" | "dead" | "silent";
export type JoinOutcome = "joined" | "dead" | "silent";

export interface JoinPort {
  offer(telegramId: bigint, code: string): Promise<JoinOffer>;
  accept(newcomer: Newcomer, code: string): Promise<JoinOutcome>;
}

export type ApprovalOutcome = "approved" | "declined" | "expired" | "failed";

export interface ApprovalPort {
  /** `telegramId` comes from the verified Telegram update, never from callback data */
  decide(telegramId: bigint, requestId: string, approve: boolean): Promise<ApprovalOutcome>;
}

/** What the owner is shown before an isolated module is let inside the hub */
export interface TrustRequest {
  requestId: string;
  name: Record<Locale, string>;
  version: string;
  author: string;
  unsigned: boolean;
  /** permissions marked as elevated risk, as the manifest names them */
  risky: string[];
}

/** How an install request ended; `ignored`: the press was not the administrator's answer */
export type InstallOutcome =
  | "approved"
  | "declined"
  | "expired"
  | "failed"
  | "withdrawn"
  | "superseded";

export type InstallDecision =
  | { kind: "ignored" }
  /** a second factor is on: Telegram cannot install, the web with a code can */
  | { kind: "stepUp" }
  | { kind: InstallOutcome; name: Record<Locale, string>; version: string };

export interface InstallApprovalPort {
  /** `telegramId` and `messageId` come from the verified update, callback data only points to the request */
  decide(
    telegramId: bigint,
    messageId: number,
    requestId: string,
    approve: boolean,
  ): Promise<InstallDecision>;
}

export interface InstallPermission {
  id: string;
  items: string[];
  limit: number | null;
  elevated: boolean;
  /** not asked for by the installed version, or asking for more */
  added: boolean;
}

/** What the administrator reads before a package started elsewhere is installed */
export interface InstallQuestion {
  requestId: string;
  name: Record<Locale, string>;
  moduleId: string;
  version: string;
  /** null for a first install */
  installedVersion: string | null;
  author: string;
  /** agent: a build the assistant made; cli: a command on the server */
  source: "agent" | "cli";
  signature: "official" | "signed" | "unsigned" | "invalid";
  publisherKey: string | null;
  /** why the signature needs a yes; null when it is in order */
  signatureConcern: "unsigned" | "bad_signature" | "publisher_changed" | null;
  trust: "builtin" | "trusted" | "isolated";
  permissions: InstallPermission[];
  removed: Array<Pick<InstallPermission, "id" | "items" | "limit">>;
  ownScreens: boolean;
  /** the administrator has a second factor, so the bot offers only a refusal and the way to the web */
  webOnly: boolean;
}

/** Telegram redelivers an update it did not get a quick answer for; the same update must not run twice */
export interface UpdateGuard {
  /** true the first time an update id is seen */
  claim(updateId: number): Promise<boolean>;
}
