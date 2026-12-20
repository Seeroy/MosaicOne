import type { NotifyAction } from "./notify.ts";

/** A block of a brief: a title and a few short lines, in the owner's language */
export interface BriefSection {
  title: string;
  lines: readonly string[];
  /** buttons under the brief; `tool` runs only a tool of the module that made the block */
  actions?: readonly NotifyAction[] | undefined;
}

export type BriefEdition = "morning" | "evening";

export interface BriefRequest {
  userId: string;
  /** the morning one looks ahead, the evening one at what stayed open */
  edition: BriefEdition;
  /** the owner's calendar day, `YYYY-MM-DD` */
  date: string;
  timeZone: string;
  locale: string;
}

export interface CounterRequest {
  userId: string;
  /** the owner's calendar day, `YYYY-MM-DD` */
  date: string;
  timeZone: string;
}

/** How many things of the module wait for the owner now (overdue, unanswered); shown beside it in the menu */
export type CounterProvider = (request: CounterRequest) => Promise<number>;

/** Returns nothing when the module has nothing to say today: an empty block is noise, not information */
export type BriefProvider = (request: BriefRequest) => Promise<readonly BriefSection[]>;
