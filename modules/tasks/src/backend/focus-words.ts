const RU = {
  until: (clock: string) => `Фокус до ${clock}`,
  paused: (minutes: number) => `Фокус на паузе · осталось ${minutes} мин`,
  done: (minutes: number) => `Фокус ${minutes} мин готов`,
  stopped: (minutes: number) => `Фокус завершён · ${minutes} мин`,
  cancelled: "Фокус отменён",
  close: (title: string) => `Отметить задачу сделанной? «${title}»`,
  rest: (minutes: number) => `Перерыв ${minutes} минут`,
  breakOver: "Перерыв окончен",
  pause: "Пауза",
  resume: "Продолжить",
  stop: "Завершить",
  closeTask: "Сделана",
  again: "Ещё помидор",
  focus: "Фокус",
  minutes: (minutes: number) => `Фокус ${minutes} мин`,
  noTask: (query: string) => `Открытой задачи «${query}» не нашлось`,
};

const EN: typeof RU = {
  until: (clock) => `Focus until ${clock}`,
  paused: (minutes) => `Focus paused · ${minutes} min left`,
  done: (minutes) => `Focus ${minutes} min done`,
  stopped: (minutes) => `Focus ended · ${minutes} min`,
  cancelled: "Focus cancelled",
  close: (title) => `Mark the task done? "${title}"`,
  rest: (minutes) => `A ${minutes} minute break`,
  breakOver: "The break is over",
  pause: "Pause",
  resume: "Resume",
  stop: "Finish",
  closeTask: "It is done",
  again: "Another pomodoro",
  focus: "Focus",
  minutes: (minutes) => `Focus ${minutes} min`,
  noTask: (query) => `No open task matches "${query}"`,
};

export const focusWords = (locale: string): typeof RU => (locale === "en" ? EN : RU);
