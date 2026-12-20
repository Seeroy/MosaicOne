/** The arithmetic of a focus session: what has been worked, what is left, when it ends */
export interface FocusClock {
  plannedMinutes: number;
  startedAt: Date;
  pausedAt: Date | null;
  pausedMs: number;
  endedAt: Date | null;
}

const MINUTE = 60_000;

/** Time worked: from the start to the end, the pause or now, without the finished pauses */
export function workedMs(session: FocusClock, now: Date): number {
  const until = session.endedAt ?? session.pausedAt ?? now;
  return Math.max(0, until.getTime() - session.startedAt.getTime() - session.pausedMs);
}

export const remainingMs = (session: FocusClock, now: Date): number =>
  Math.max(0, session.plannedMinutes * MINUTE - workedMs(session, now));

/** When a running session reaches its planned length */
export const endsAt = (session: FocusClock, now: Date): Date =>
  new Date(now.getTime() + remainingMs(session, now));

export const minutesOf = (ms: number): number => Math.round(ms / MINUTE);

export interface FocusCommand {
  action: "start" | "pause" | "resume" | "stop";
  minutes: number;
  /** words that name the task, empty for a session without one */
  query: string;
}

const WORDS: Readonly<Record<string, FocusCommand["action"]>> = {
  stop: "stop",
  стоп: "stop",
  завершить: "stop",
  pause: "pause",
  пауза: "pause",
  resume: "resume",
  продолжить: "resume",
};

export const DEFAULT_MINUTES = 25;

/** What was typed after `/focus`: `50 report`, `report`, `stop`, nothing */
export function parseFocusCommand(args: string): FocusCommand {
  const text = args.trim();
  const word = WORDS[text.toLowerCase()];
  if (word) return { action: word, minutes: DEFAULT_MINUTES, query: "" };
  const match = /^(\d{1,3})(?:\s+(?:мин(?:ут)?|min(?:utes)?)\.?)?(?:\s+(.*))?$/su.exec(text);
  const minutes = match ? Math.min(240, Math.max(1, Number(match[1]))) : DEFAULT_MINUTES;
  return { action: "start", minutes, query: (match ? (match[2] ?? "") : text).trim() };
}
