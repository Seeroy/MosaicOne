import type { ToolLabel } from "@mosaic/sdk";

/** What the owner reads about a call of each tool, in the chat and on cards */
export const LABELS = {
  list: { ru: "Список вещей", en: "The list of things" },
  add: { ru: "Новая вещь", en: "New thing" },
  remind: { ru: "Напоминание о вещи", en: "Reminder about a thing" },
  step: { ru: "Первый шаг", en: "First step" },
  remove: { ru: "Удаление из списка", en: "Removal from the list" },
} as const satisfies Record<string, ToolLabel>;
