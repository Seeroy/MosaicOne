import { type AskDeclarationsInput, type ExpectationProvider, addDays } from "@mosaic/sdk";
import type { TasksStore } from "./tasks-store.ts";

export const taskAsks: AskDeclarationsInput = {
  intakes: [
    {
      id: "task",
      tool: "tasks.create",
      title: { ru: "Задача", en: "Task" },
      about: "Something the owner has to do, with its due day when they named one",
      fields: ["title", "dueOn", "priority"],
      textField: "title",
    },
  ],
  followUps: [
    {
      id: "remind",
      after: "tasks.create",
      offer: "mosaic.reminders/reminder",
      question: {
        ru: "Напомнить о задаче «{title}» в 10:00 в день срока?",
        en: 'Remind you of "{title}" at 10:00 on its due day?',
      },
      when: ["dueOn"],
      // a reminder for this morning would fire the moment it is made
      ahead: ["dueOn"],
      unless: ["repeat"],
      prefill: { text: "{title}", at: "{dueOn}T10:00" },
    },
  ],
  missing: [
    {
      id: "due",
      after: "tasks.create",
      field: "dueOn",
      unless: ["repeat"],
      question: { ru: "Когда сделать «{title}»?", en: 'When is "{title}" due?' },
      input: "date",
      choices: [
        { label: { ru: "Сегодня", en: "Today" }, value: "$today" },
        { label: { ru: "Завтра", en: "Tomorrow" }, value: "$tomorrow" },
        { label: { ru: "Через неделю", en: "In a week" }, value: "$week" },
      ],
      fill: { tool: "tasks.reschedule", input: { id: "{id}" }, field: "dueOn" },
    },
  ],
};

const LIMIT = 100;

/** The evening talk asks about tomorrow while nothing is due on it */
export function taskExpectations(store: TasksStore): ExpectationProvider {
  return async ({ userId, date, locale }) => {
    const tomorrow = addDays(date, 1);
    const planned = (
      await store.list(userId, { view: "upcoming", today: date, limit: LIMIT })
    ).filter((task) => task.dueOn === tomorrow).length;
    const english = locale === "en";
    return [
      {
        id: "tomorrow",
        intake: "task",
        question: english ? "What is there to do tomorrow?" : "Что нужно сделать завтра?",
        filled: planned > 0,
        ...(planned > 0 && {
          summary: english ? `Tasks for tomorrow: ${planned}` : `Задач на завтра: ${planned}`,
        }),
      },
    ];
  };
}
