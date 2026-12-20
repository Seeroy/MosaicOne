import { describe, expect, test } from "bun:test";
import { parsePhrase } from "./phrase.ts";

// Thursday 3 December 2026, 13:00 in Moscow
const NOW = new Date("2026-12-03T10:00:00Z");
const read = (text: string) => parsePhrase(text, NOW, "Europe/Moscow");

describe("dates in Russian", () => {
  test.each([
    ["позвонить в Acme завтра в 10", "2026-12-04", "10:00", "позвонить в Acme"],
    ["в пятницу сдать отчёт", "2026-12-04", null, "сдать отчёт"],
    ["в четверг созвон", "2026-12-10", null, "созвон"],
    ["через 2 часа проверить почту", "2026-12-03", "15:00", "проверить почту"],
    ["через полчаса чай", "2026-12-03", "13:30", "чай"],
    ["через 3 дня оплатить счёт", "2026-12-06", null, "оплатить счёт"],
    ["через неделю в 9 вечера отзыв", "2026-12-10", "21:00", "отзыв"],
    ["послезавтра вечером билеты", "2026-12-05", "19:00", "билеты"],
    ["15 января в 18:30 ужин", "2027-01-15", "18:30", "ужин"],
    ["сдать до 25.12", "2026-12-25", null, "сдать до"],
    ["в 9 зарядка", "2026-12-04", "09:00", "зарядка"],
    ["в 18 зарядка", "2026-12-03", "18:00", "зарядка"],
  ])("%s", (text, date, time, rest) => {
    expect(read(text)).toEqual({ date, time, rest });
  });
});

describe("dates in English", () => {
  test.each([
    ["call Acme tomorrow at 10am", "2026-12-04", "10:00", "call Acme"],
    ["report on Friday", "2026-12-04", null, "report"],
    ["in 2 hours check mail", "2026-12-03", "15:00", "check mail"],
    ["in an hour stretch", "2026-12-03", "14:00", "stretch"],
    ["pay rent December 28", "2026-12-28", null, "pay rent"],
    ["standup 7 pm", "2026-12-03", "19:00", "standup"],
    ["2027-02-01 renew", "2027-02-01", null, "renew"],
  ])("%s", (text, date, time, rest) => {
    expect(read(text)).toEqual({ date, time, rest });
  });
});

describe("what is not a date", () => {
  test.each(["купить молоко", "meet in the office", "31.02 не бывает", "версия 25 готова"])(
    "%s",
    (text) => {
      expect(read(text)).toBeNull();
    },
  );
});
