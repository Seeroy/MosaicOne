import { toLocale } from "@mosaic/i18n";
import type { TaskReason } from "./schemas.ts";

export const TASK_TEXTS = {
  ru: {
    progress: (done: number, total: number): string => `Готово шагов: ${done} из ${total}`,
    spent: (rub: string, limit: string): string => `потрачено ${rub} из ${limit} ₽`,
    waiting: (count: number): string => `Ждут вашего решения: ${count}`,
    done: (title: string): string => `Задача «${title}» выполнена`,
    paused: (title: string): string => `Задача «${title}» на паузе`,
    stopped: (title: string): string => `Задача «${title}» остановлена`,
    state: { active: "идёт", paused: "на паузе", done: "выполнена", stopped: "остановлена" },
    runs: (done: number, max: number): string => `запусков: ${done} из ${max}`,
    levels: {
      auto: "Подтверждения: «Авто»",
      auto_plus: "Подтверждения: «Авто+», пишет без карточек",
    },
    reasons: {
      owner: "остановлена вами",
      decision: "нужно ваше решение",
      no_progress: "несколько запусков подряд без продвижения",
      failures: "три запуска подряд закончились ошибкой",
      ai_unavailable: "ИИ недоступен, задача продолжится, когда он вернётся",
      budget: "лимит денег исчерпан",
      time: "время вышло",
      runs: "закончились разрешённые запуски",
    } satisfies Record<TaskReason, string>,
  },
  en: {
    progress: (done: number, total: number): string => `Steps done: ${done} of ${total}`,
    spent: (rub: string, limit: string): string => `spent ${rub} of ${limit} RUB`,
    waiting: (count: number): string => `Waiting for your decision: ${count}`,
    done: (title: string): string => `The task "${title}" is done`,
    paused: (title: string): string => `The task "${title}" is paused`,
    stopped: (title: string): string => `The task "${title}" was stopped`,
    state: { active: "running", paused: "paused", done: "done", stopped: "stopped" },
    runs: (done: number, max: number): string => `runs: ${done} of ${max}`,
    levels: {
      auto: "Confirmations: Auto",
      auto_plus: "Confirmations: Auto+, writes without cards",
    },
    reasons: {
      owner: "stopped by you",
      decision: "your decision is needed",
      no_progress: "several runs in a row made no progress",
      failures: "three runs in a row failed",
      ai_unavailable: "AI is unavailable, the task goes on when it is back",
      budget: "the money limit is used up",
      time: "the time is up",
      runs: "the allowed runs are used up",
    } satisfies Record<TaskReason, string>,
  },
} as const;

export const taskTexts = (language: string): (typeof TASK_TEXTS)["ru" | "en"] =>
  TASK_TEXTS[toLocale(language)];
