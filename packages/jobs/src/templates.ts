import { toLocale } from "@mosaic/i18n";
import type { JobFields } from "./schemas.ts";

export const JOB_TEMPLATE_KEYS = [
  "weekly-review",
  "source-digest",
  "page-watch",
  "rate-watch",
] as const;
type JobTemplateKey = (typeof JOB_TEMPLATE_KEYS)[number];

export type JobTemplate = Pick<
  JobFields,
  "title" | "instruction" | "rrule" | "time" | "modelRole" | "format"
> & { key: JobTemplateKey };

type Plan = Pick<JobTemplate, "rrule" | "time" | "modelRole" | "format">;

const PLANS = {
  "weekly-review": {
    rrule: "FREQ=WEEKLY;BYDAY=SU",
    time: "18:00",
    modelRole: "chat",
    format: "auto",
  },
  "source-digest": { rrule: "FREQ=DAILY", time: "09:00", modelRole: "chat", format: "digest" },
  "page-watch": { rrule: "FREQ=DAILY", time: "10:00", modelRole: "fast", format: "auto" },
  "rate-watch": {
    rrule: "FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR",
    time: "12:00",
    modelRole: "fast",
    format: "text",
  },
} as const satisfies Record<JobTemplateKey, Plan>;

type Texts = Record<JobTemplateKey, Pick<JobTemplate, "title" | "instruction">>;

// the instruction names the data, not the modules: a source that is not installed is left out by the model
const TEXTS = {
  ru: {
    "weekly-review": {
      title: "Еженедельный обзор",
      instruction: [
        "Сделай мой еженедельный обзор по моим данным: задачам, напоминаниям, календарю и заметкам.",
        "1. Закрыто: задачи, выполненные за последние 7 дней (дату выполнения смотри в самой задаче), и прошедшие события и напоминания недели.",
        "2. Висит: просроченные задачи и то, что давно открыто без движения.",
        "3. Отложено: задачи без срока и со сроком дальше следующей недели.",
        "4. Цели и план на следующую неделю: события и задачи со сроком на ближайшие 7 дней, три цели, которые ты предлагаешь, и когда на них есть свободное время. Если есть инструмент, который раскладывает неделю по дням, вызови его: раскладка придёт черновиком, который я приму или отклоню.",
        "Присылай обзор всегда, даже если неделя была пустой. Раздел, для которого нет данных или инструмента, назови одной строкой и не выдумывай. Ничего не меняй сам.",
      ].join("\n"),
    },
    "source-digest": {
      title: "Подборка по источникам",
      instruction: [
        "Темы: [впиши темы].",
        "Просмотри источники задания и пришли новые материалы по этим темам за последние сутки, не больше семи, каждый со ссылкой и одной-двумя фразами о сути. Если источники не указаны, найди материалы поиском.",
        "Не добирай до семи слабыми материалами. Источник, который не ответил, назови одной строкой.",
      ].join("\n"),
    },
    "page-watch": {
      title: "Слежу за страницей или лентой",
      instruction: [
        "Что ждём: [например, выход новой версии X]. Страницу или ленту смотри в источниках задания.",
        "Прочитай её и сообщи только о новом: что появилось или изменилось, со ссылкой. Ключом для проверки на повтор бери номер версии или адрес записи.",
        "Если ожидаемое не случилось, ничего не присылай. Если страница не открылась, скажи об этом.",
      ].join("\n"),
    },
    "rate-watch": {
      title: "Курс или цена",
      instruction: [
        "Что смотреть: [например, курс доллара Банка России или цену товара по ссылке].",
        "Возьми значение из открытого источника (из источников задания, если они указаны) и пришли его одной-двумя строками: значение, на какую дату, ссылка. Если источник сам показывает изменение, добавь его.",
        "Условие, при котором присылать: [всегда или, например, только если ниже 80]. Значение не вычисляй и не придумывай: если его не удалось прочитать, так и напиши.",
      ].join("\n"),
    },
  },
  en: {
    "weekly-review": {
      title: "Weekly review",
      instruction: [
        "Write my weekly review from my data: tasks, reminders, the calendar and notes.",
        "1. Done: tasks completed in the last 7 days (the task itself tells when), and the events and reminders of the week.",
        "2. Hanging: overdue tasks and what has been open for long without moving.",
        "3. Put off: what waits for later, such as tasks without a date or dated after next week.",
        "4. Goals and plan for next week: events and tasks of the next 7 days, three goals you propose and when there is free time for them. If a tool can spread the week over its days, call it: the plan arrives as a draft I accept or decline.",
        "Always send the review, even for an empty week. Name a section with no data or no tool in one line and invent nothing. Change nothing yourself.",
      ].join("\n"),
    },
    "source-digest": {
      title: "Digest from my sources",
      instruction: [
        "Topics: [name the topics].",
        "Go through the sources of the job and send what is new on these topics over the last day, seven items at most, each with its link and a sentence or two on the point. With no sources listed, search the web.",
        "Do not pad the list with weak items. Name a source that did not answer in one line.",
      ].join("\n"),
    },
    "page-watch": {
      title: "Watch a page or a feed",
      instruction: [
        "What we wait for: [for example, a new version of X]. The page or feed is in the sources of the job.",
        "Read it and report only what is new: what appeared or changed, with the link. Use the version number or the address of the entry as the key when you check for repeats.",
        "Send nothing while the awaited thing has not happened. If the page did not open, say so.",
      ].join("\n"),
    },
    "rate-watch": {
      title: "A rate or a price",
      instruction: [
        "What to look at: [for example, the dollar rate of the Bank of Russia or the price of a product by its link].",
        "Take the value from an open source (from the sources of the job when listed) and send it in a line or two: the value, its date, the link. Add the change when the source itself shows one.",
        "When to send: [always or, for example, only below 80]. Never work out or make up a value: if it could not be read, say so.",
      ].join("\n"),
    },
  },
} as const satisfies Record<"ru" | "en", Texts>;

export function jobTemplates(language: string): JobTemplate[] {
  const text = TEXTS[toLocale(language)];
  return JOB_TEMPLATE_KEYS.map((key) => ({ key, ...text[key], ...PLANS[key] }));
}
