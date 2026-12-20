// When the main conversation moves on to a new part and what may hold it back (ADR-0048)

export const DEFAULT_NEW_PART_AFTER_HOURS = 10;
export const MAX_NEW_PART_AFTER_HOURS = 720;

const HOUR_MS = 60 * 60 * 1000;

export interface TalkState {
  /** the owner's setting; null: a part never ends by itself */
  afterHours: number | null;
  /** the newest message of the talk in the current part, null while there is none */
  lastTalkAt: Date | null;
  /** when the owner moved to the current part by hand */
  resumedAt: Date | null;
}

/** an empty part already counts as new */
export function silenceEndsPart(state: TalkState, now: Date): boolean {
  if (state.afterHours === null || state.lastTalkAt === null) return false;
  const since = Math.max(state.lastTalkAt.getTime(), state.resumedAt?.getTime() ?? 0);
  return now.getTime() - since >= state.afterHours * HOUR_MS;
}
