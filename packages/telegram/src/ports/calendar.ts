export type AgendaPeriod = "day" | "threeDays" | "week" | "month" | "year";

export interface Agenda {
  period: AgendaPeriod;
  /** the first and the last day shown, inclusive */
  from: string;
  to: string;
  /** a day inside the period before and inside the one after */
  previous: string;
  next: string;
  /** only the days that have something */
  days: ReadonlyArray<{
    date: string;
    entries: ReadonlyArray<{
      /** `HH:mm`, null for the whole day */
      start: string | null;
      end: string | null;
      title: string;
      location: string;
      done: boolean;
    }>;
  }>;
  /** names of the module layers that did not answer */
  failed: readonly string[];
}

export type AgendaRequest =
  /** the words after /cal */
  | { kind: "phrase"; text: string }
  /** a button: `date` null for today */
  | { kind: "period"; period: AgendaPeriod; date: string | null };

export interface CalendarPort {
  /** `telegramId` comes from the verified Telegram update; null when nobody owns it */
  agenda(telegramId: bigint, request: AgendaRequest): Promise<Agenda | "unknownPhrase" | null>;
}
