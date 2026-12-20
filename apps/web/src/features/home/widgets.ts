import type { GridItem } from "@/features/calendar/calendar-items";

export interface DayData {
  today: string;
  now: string;
  items: readonly GridItem[];
  /** what was due before today and still waits */
  overdue: readonly GridItem[];
  hour24: boolean;
}

export const SOURCES = ["run", "module", "job", "automation", "background", "search"] as const;
export const TONES = [
  "[--tone:var(--tile-notes)]",
  "[--tone:var(--tile-tasks)]",
  "[--tone:var(--accent-text)]",
  "[--tone:var(--tile-calendar)]",
  "[--tone:var(--tile-reminders)]",
  "[--tone:var(--tile-work)]",
] as const;
