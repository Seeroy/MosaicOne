import { toLocale, type Locale } from "@mosaic/i18n";
// What the hub says when it asks by itself; stored with the question in the owner's language

const RU = {
  evening: "Как прошёл день?",
  card: "Вот что запишу",
  filled: "Уже записано:",
  gaps: "Чего не хватает:",
  reply: "Ответьте сообщением или голосом, разложу по разделам",
  fill: "Заполните, что нужно, кнопками ниже",
  nothing: "Не нашёл, что записать. Попробуйте сказать иначе",
  failed: "Не получилось разобрать ответ",
  hint: "Подсказка",
  hints: {
    schedule: {
      title: "Это можно делать по расписанию",
      body: "Задание само соберёт подборку или обзор в нужный день и пришлёт сюда",
    },
    memory: {
      title: "Хаб умеет запоминать",
      body: "Скажите «запомни...», и это будет учтено в следующих разговорах",
    },
    quiet: {
      title: "Можно настроить тихие часы",
      body: "Несрочное не будет беспокоить ночью и во время фокуса",
    },
    home: {
      title: "Главную можно собрать под себя",
      body: "Виджеты переставляются и добавляются, нужное окажется на первом экране",
    },
  },
} as const;

type Texts = {
  [Key in keyof Omit<typeof RU, "hints">]: string;
} & { hints: Record<keyof typeof RU.hints, { title: string; body: string }> };

const EN: Texts = {
  evening: "How did your day go?",
  card: "This is what I will save",
  filled: "Already saved:",
  gaps: "Still missing:",
  reply: "Reply with a message or your voice and I will sort it into sections",
  fill: "Fill in what you need with the buttons below",
  nothing: "I found nothing to save. Try saying it another way",
  failed: "I could not sort the answer",
  hint: "Hint",
  hints: {
    schedule: {
      title: "This can run on a schedule",
      body: "A job collects a digest or a review on the day you choose and sends it here",
    },
    memory: {
      title: "The hub can remember things",
      body: "Say 'remember...' and it will be taken into account later",
    },
    quiet: {
      title: "You can set quiet hours",
      body: "What is not urgent will not bother you at night or during focus",
    },
    home: {
      title: "Make the home screen yours",
      body: "Move and add widgets so that what matters is on the first screen",
    },
  },
};

const TEXTS = { en: EN, ru: RU } satisfies Record<Locale, Texts>;

export const askTexts = (language: string): Texts => TEXTS[toLocale(language)];
