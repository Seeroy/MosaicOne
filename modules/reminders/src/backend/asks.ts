import type { AskDeclarationsInput } from "@mosaic/sdk";

export const reminderAsks: AskDeclarationsInput = {
  intakes: [
    {
      id: "reminder",
      tool: "reminders.create",
      title: { ru: "Напоминание", en: "Reminder" },
      about: "Something the owner wants to be reminded of at a time they named",
      fields: ["text", "at"],
      textField: "text",
    },
  ],
};
