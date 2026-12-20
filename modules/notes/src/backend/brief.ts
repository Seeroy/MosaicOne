import { type BriefProvider, zonedToUtc } from "@mosaic/sdk";
import type { NotesStore } from "./notes-store.ts";

const LINES = 5;
const MOST = 100;

/** Only in the evening: what was written down during the day, so it is not forgotten there */
export function notesBrief(store: NotesStore): BriefProvider {
  return async ({ userId, edition, date, timeZone, locale }) => {
    if (edition !== "evening") return [];
    const written = await store.createdSince(userId, zonedToUtc(`${date}T00:00`, timeZone), MOST);
    const lines = written.slice(0, LINES);
    if (written.length > LINES) {
      const rest = written.length - LINES;
      lines.push(locale === "en" ? `...and ${rest} more` : `...и ещё ${rest}`);
    }
    return [{ title: locale === "en" ? "New notes today" : "Новые заметки за день", lines }];
  };
}
