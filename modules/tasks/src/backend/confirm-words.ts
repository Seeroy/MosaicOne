const RU = {
  task: "Задача",
  owner: "Владелец списка",
  sharedList: "Общий список",
  done: "Отметка",
  ticked: "выполнена",
  unticked: "снова в работе",
  newDue: "Новый срок",
  newTitle: "Новое название",
  newNotes: "Новое описание",
  priority: "Приоритет",
  priorities: ["нет", "низкий", "средний", "высокий"],
  estimate: "Оценка",
  minutes: (n: number): string => `${n} мин`,
  list: "Список",
  repeat: "Повтор",
  none: "нет",
  newItems: "Новые пункты",
  remove: (title: string): string => `Удалить задачу «${title}»`,
};

const EN: typeof RU = {
  task: "Task",
  owner: "Owner of the list",
  sharedList: "Shared list",
  done: "Mark",
  ticked: "done",
  unticked: "open again",
  newDue: "New due day",
  newTitle: "New title",
  newNotes: "New notes",
  priority: "Priority",
  priorities: ["none", "low", "medium", "high"],
  estimate: "Estimate",
  minutes: (n) => `${n} min`,
  list: "List",
  repeat: "Repeat",
  none: "none",
  newItems: "New items",
  remove: (title) => `Delete the task "${title}"`,
};

/** What a confirmation card says, in the owner's language */
export const confirmWords = (locale: string): typeof RU => (locale === "en" ? EN : RU);
