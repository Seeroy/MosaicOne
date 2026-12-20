import { nextOccurrence, parseRule, addDays } from "@mosaic/sdk";

export const normalizeRule = (rule: string): string =>
  rule
    .trim()
    .toUpperCase()
    .replace(/^RRULE:/, "");

export function isRule(rule: string): boolean {
  try {
    parseRule(normalizeRule(rule));
    return true;
  } catch {
    return false;
  }
}

/** skipped days are not replayed: a daily task closed after a week away comes back once, for today */
export function nextDue(
  rule: string,
  seriesStart: string,
  dueOn: string | null,
  today: string,
): string | null {
  const yesterday = addDays(today, -1);
  const after = dueOn !== null && dueOn > yesterday ? dueOn : yesterday;
  // a due day has no zone, so the rule is walked on the calendar alone
  const at = nextOccurrence(rule, `${seriesStart}T00:00`, "UTC", new Date(`${after}T00:00:00Z`));
  return at ? at.toISOString().slice(0, 10) : null;
}
