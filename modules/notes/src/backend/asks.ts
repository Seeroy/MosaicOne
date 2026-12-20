import { type AskDeclarationsInput, type ExpectationProvider, zonedToUtc } from "@mosaic/sdk";
import type { NotesStore } from "./notes-store.ts";

export const noteAsks: AskDeclarationsInput = {
  intakes: [
    {
      id: "note",
      tool: "notes.create",
      title: { ru: "Заметка", en: "Note" },
      about: "A thought, an event or an impression worth keeping that is not something to do",
      fields: ["title", "body"],
      textField: "title",
    },
  ],
};

const MOST = 100;

/** The evening talk asks what is worth keeping of a day with no note yet */
export function noteExpectations(store: NotesStore): ExpectationProvider {
  return async ({ userId, date, timeZone, locale }) => {
    const written = await store.createdSince(userId, zonedToUtc(`${date}T00:00`, timeZone), MOST);
    const english = locale === "en";
    return [
      {
        id: "day",
        intake: "note",
        question: english ? "What is worth keeping of today?" : "Что запомнить о сегодняшнем дне?",
        filled: written.length > 0,
        ...(written.length > 0 && {
          summary: english
            ? `Notes today: ${written.length}`
            : `Заметок за день: ${written.length}`,
        }),
      },
    ];
  };
}
