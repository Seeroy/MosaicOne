/** Where an open task stands against the owner's day */
export const BUCKETS = ["overdue", "today", "week", "later", "none"] as const;
export type DueBucket = (typeof BUCKETS)[number];

/** `weekEnd` is the day a week after `today`; days arrive as `YYYY-MM-DD`, so they compare as text */
export function bucketOf(dueOn: string | null, today: string, weekEnd: string): DueBucket {
  if (dueOn === null) return "none";
  if (dueOn < today) return "overdue";
  if (dueOn === today) return "today";
  return dueOn <= weekEnd ? "week" : "later";
}
