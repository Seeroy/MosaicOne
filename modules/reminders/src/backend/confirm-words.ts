const RU = {
  reminder: "Напоминание",
  now: "Сейчас",
  newTime: "Новое время",
  repeat: "Повтор",
  none: "нет",
  remove: (text: string, at: string): string => `Удалить напоминание «${text}» (${at})`,
};

const EN: typeof RU = {
  reminder: "Reminder",
  now: "Now",
  newTime: "New time",
  repeat: "Repeat",
  none: "none",
  remove: (text, at) => `Delete the reminder "${text}" (${at})`,
};

/** What a confirmation card says, in the owner's language */
export const confirmWords = (locale: string): typeof RU => (locale === "en" ? EN : RU);
