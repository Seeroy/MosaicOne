import type { ToolLabel } from "@mosaic/sdk";

export const LABELS = {
  search: { ru: "Поиск задач", en: "Task search" },
  get: { ru: "Чтение задачи", en: "Reading a task" },
  lists: { ru: "Списки задач", en: "Task lists" },
  sharedLists: { ru: "Списки, которыми поделились", en: "Lists shared with you" },
  sharedTasks: { ru: "Общий список задач", en: "A shared task list" },
  sharedAdd: { ru: "Новая задача в общем списке", en: "New task in a shared list" },
  sharedUpdate: { ru: "Изменение задачи в общем списке", en: "Change in a shared list" },
  sharedRemove: { ru: "Удаление задачи из общего списка", en: "Task deletion in a shared list" },
  create: { ru: "Новая задача", en: "New task" },
  createFor: (when: string): ToolLabel => ({ ru: `Задача на ${when}`, en: `Task for ${when}` }),
  update: { ru: "Изменение задачи", en: "Task change" },
  complete: { ru: "Задача выполнена", en: "Task done" },
  reopen: { ru: "Вернуть задачу в работу", en: "Task open again" },
  reschedule: { ru: "Перенос задачи", en: "Task move" },
  rescheduleTo: (when: string): ToolLabel => ({
    ru: `Перенести на ${when}`,
    en: `Move to ${when}`,
  }),
  undate: { ru: "Убрать срок задачи", en: "Drop the due day" },
  remove: { ru: "Удаление задачи", en: "Task deletion" },
  addItems: { ru: "Пункты чек-листа", en: "Checklist items" },
  checkItem: { ru: "Пункт отмечен", en: "Item ticked" },
  uncheckItem: { ru: "Отметка с пункта снята", en: "Item unticked" },
  planDay: { ru: "План дня", en: "Day plan" },
  planWeek: { ru: "План недели", en: "Week plan" },
  acceptPlan: { ru: "План дня в календарь", en: "Day plan to the calendar" },
  clearPlan: { ru: "Убрать план дня", en: "Clear the day plan" },
  carryOver: { ru: "Перенос несделанного", en: "Carry over what is left" },
  dropDue: { ru: "Снять сроки с несделанного", en: "Drop the due days of what is left" },
  goals: { ru: "Цели дня", en: "Goals of the day" },
  setGoals: { ru: "Изменение целей дня", en: "Change of the goals" },
  remind: { ru: "Напоминание о задаче", en: "Reminder about a task" },
  remindAt: (when: string): ToolLabel => ({
    ru: `Напоминание о задаче на ${when}`,
    en: `Reminder about a task ${when}`,
  }),
  focusStatus: { ru: "Состояние фокуса", en: "Focus state" },
  focusStart: { ru: "Запуск фокуса", en: "Focus start" },
  focusFor: (minutes: number): ToolLabel => ({
    ru: `Фокус на ${minutes} мин`,
    en: `Focus for ${minutes} min`,
  }),
  focusPause: { ru: "Пауза фокуса", en: "Focus pause" },
  focusResume: { ru: "Продолжить фокус", en: "Focus resume" },
  focusStop: { ru: "Завершение фокуса", en: "Focus finish" },
} as const satisfies Record<string, ToolLabel | ((value: never) => ToolLabel)>;

const DUE = {
  ru: { today: "на сегодня", overdue: "просроченные", week: "на неделю", done: "выполненные" },
  en: { today: "for today", overdue: "overdue", week: "for the week", done: "done" },
} as const;

/** The filters of a search in words; null when it asks for every open task */
export function searchedFor(
  input: {
    query?: string | undefined;
    list?: string | undefined;
    due?: "today" | "overdue" | "week" | undefined;
    status: "open" | "done";
  },
  locale: string,
): string | null {
  const words = DUE[locale === "en" ? "en" : "ru"];
  const parts = [
    input.query,
    input.list,
    input.due && words[input.due],
    input.status === "done" ? words.done : undefined,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(", ") : null;
}
