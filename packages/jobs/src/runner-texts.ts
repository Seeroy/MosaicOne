export const RUN_TEXTS = {
  ru: {
    drafts: (count: number): string => `Предложено изменений, ждут решения: ${count}`,
    draftsOnly: (title: string): string => `«${title}» предлагает изменения`,
    paused: (title: string): string => `Задание «${title}» остановлено после трёх ошибок подряд`,
    pausedBody: "Откройте журнал запусков, исправьте причину и включите задание снова",
    overRun: (title: string, limit: string): string =>
      `Запуск «${title}» остановлен: бюджет ${limit} ₽ на запуск исчерпан`,
    overRunBody: "Результата нет. Поднимите бюджет на запуск или сузьте задание.",
    limit: (title: string, reason: string): string => `«${title}» не запущено: ${reason}`,
    reasons: {
      limit_day: "дневной лимит расходов на ИИ исчерпан",
      limit_period: "лимит расходов на ИИ за период исчерпан",
      limit_shared: "месячный лимит на общие ключи ИИ исчерпан",
      limit_job_month: "месячный бюджет задания исчерпан",
      ai_unavailable: "ИИ недоступен",
    },
  },
  en: {
    drafts: (count: number): string => `Changes proposed and waiting for you: ${count}`,
    draftsOnly: (title: string): string => `"${title}" proposes changes`,
    paused: (title: string): string =>
      `The job "${title}" was paused after three failures in a row`,
    pausedBody: "Open the run log, fix the cause and switch the job on again",
    overRun: (title: string, limit: string): string =>
      `The run of "${title}" was stopped: the budget of ${limit} RUB per run is used up`,
    overRunBody: "There is no result. Raise the budget per run or narrow the task.",
    limit: (title: string, reason: string): string => `"${title}" did not run: ${reason}`,
    reasons: {
      limit_day: "the daily AI spending limit is used up",
      limit_period: "the AI spending limit for the period is used up",
      limit_shared: "the monthly limit on the shared AI keys is used up",
      limit_job_month: "the monthly budget of the job is used up",
      ai_unavailable: "AI is unavailable",
    },
  },
} as const;

export type LimitReason = keyof (typeof RUN_TEXTS)["en"]["reasons"];
