const RU = {
  note: "Заметка",
  newTitle: "Новое название",
  newText: "Новый текст",
  pinned: "Закреплена",
  tags: "Теги",
  yes: "да",
  no: "нет",
  remove: (title: string): string => `Удалить заметку «${title}»`,
};

const EN: typeof RU = {
  note: "Note",
  newTitle: "New title",
  newText: "New text",
  pinned: "Pinned",
  tags: "Tags",
  yes: "yes",
  no: "no",
  remove: (title) => `Delete the note "${title}"`,
};

/** What a confirmation card says, in the owner's language */
export const confirmWords = (locale: string): typeof RU => (locale === "en" ? EN : RU);
