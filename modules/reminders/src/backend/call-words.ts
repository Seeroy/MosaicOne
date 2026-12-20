import type { ToolLabel } from "@mosaic/sdk";

export const LABELS = {
  create: { ru: "Новое напоминание", en: "New reminder" },
  createFor: (when: string): ToolLabel => ({
    ru: `Напоминание на ${when}`,
    en: `Reminder ${when}`,
  }),
  upcoming: { ru: "Предстоящие напоминания", en: "Upcoming reminders" },
  past: { ru: "Прошедшие напоминания", en: "Past reminders" },
  snooze: { ru: "Отложить напоминание", en: "Snooze a reminder" },
  snoozeFor: (minutes: number): ToolLabel => ({
    ru: `Отложить на ${minutes} мин`,
    en: `Snooze for ${minutes} min`,
  }),
  done: { ru: "Напоминание выполнено", en: "Reminder done" },
  reschedule: { ru: "Перенос напоминания", en: "Reminder move" },
  rescheduleTo: (when: string): ToolLabel => ({
    ru: `Напоминание перенести на ${when}`,
    en: `Move the reminder to ${when}`,
  }),
  remove: { ru: "Удаление напоминания", en: "Reminder deletion" },
} as const satisfies Record<string, ToolLabel | ((value: never) => ToolLabel)>;
