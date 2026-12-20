import type { ToolLabel } from "@mosaic/sdk";

export const LABELS = {
  search: { ru: "Поиск в заметках", en: "Note search" },
  latest: { ru: "Последние заметки", en: "Latest notes" },
  get: { ru: "Чтение заметки", en: "Reading a note" },
  create: { ru: "Новая заметка", en: "New note" },
  update: { ru: "Изменение заметки", en: "Note change" },
  archive: { ru: "Заметка в архив", en: "Note to the archive" },
  unarchive: { ru: "Заметка из архива", en: "Note out of the archive" },
  remove: { ru: "Удаление заметки", en: "Note deletion" },
  sharedNotes: { ru: "Заметки, которыми поделились", en: "Notes shared with you" },
  sharedNote: { ru: "Чтение общей заметки", en: "Reading a shared note" },
} as const satisfies Record<string, ToolLabel>;
