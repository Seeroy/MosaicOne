import { describe, expect, test } from "bun:test";
import { parsePeriod } from "./phrase.ts";

// a Thursday
const TODAY = "2026-12-03";
const of = (text: string): string | null => {
  const found = parsePeriod(text, TODAY);
  return found ? `${found.view} ${found.date}` : null;
};

describe("parsePeriod", () => {
  test("days by name and by distance", () => {
    expect(of("сегодня")).toBe("day 2026-12-03");
    expect(of("Завтра")).toBe("day 2026-12-04");
    expect(of("послезавтра")).toBe("day 2026-12-05");
    expect(of("yesterday")).toBe("day 2026-12-02");
    expect(of("через 3 дня")).toBe("day 2026-12-06");
    expect(of("in 2 days")).toBe("day 2026-12-05");
    expect(of("2 дня назад")).toBe("day 2026-12-01");
  });

  test("weeks, months, years and the weekend", () => {
    expect(of("следующая неделя")).toBe("week 2026-12-10");
    expect(of("на следующей неделе")).toBe("week 2026-12-10");
    expect(of("прошлую неделю")).toBe("week 2026-11-26");
    expect(of("next week")).toBe("week 2026-12-10");
    expect(of("через неделю")).toBe("week 2026-12-10");
    expect(of("следующий месяц")).toBe("month 2027-01-03");
    expect(of("this month")).toBe("month 2026-12-03");
    expect(of("2 months ago")).toBe("month 2026-10-03");
    expect(of("в следующем году")).toBe("year 2027-12-03");
    expect(of("2027")).toBe("year 2027-01-01");
    expect(of("в 2028 году")).toBe("year 2028-01-01");
    expect(of("выходные")).toBe("threeDays 2026-12-05");
    expect(of("next weekend")).toBe("threeDays 2026-12-12");
  });

  test("weekdays look forward unless asked to look back", () => {
    expect(of("пятница")).toBe("day 2026-12-04");
    expect(of("в четверг")).toBe("day 2026-12-03");
    expect(of("в следующий четверг")).toBe("day 2026-12-10");
    expect(of("прошлую среду")).toBe("day 2026-12-02");
    expect(of("monday")).toBe("day 2026-12-07");
  });

  test("a month without a year is the nearest one that has not passed", () => {
    expect(of("март")).toBe("month 2027-03-01");
    expect(of("в марте")).toBe("month 2027-03-01");
    expect(of("декабрь")).toBe("month 2026-12-01");
    expect(of("прошлый март")).toBe("month 2026-03-01");
    expect(of("март 2028")).toBe("month 2028-03-01");
    expect(of("may")).toBe("month 2027-05-01");
  });

  test("dates", () => {
    expect(of("15 марта")).toBe("day 2027-03-15");
    expect(of("march 15th")).toBe("day 2027-03-15");
    expect(of("31 декабря")).toBe("day 2026-12-31");
    expect(of("3 декабря")).toBe("day 2026-12-03");
    expect(of("15 марта 2026")).toBe("day 2026-03-15");
    expect(of("2026-12-24")).toBe("day 2026-12-24");
    expect(of("24.12")).toBe("day 2026-12-24");
    expect(of("01.02.2027")).toBe("day 2027-02-01");
  });

  test("what is not about time names no period", () => {
    for (const text of ["", "купить молоко", "31 февраля", "день", "март апрель", "45 марта", "99"])
      expect(of(text)).toBeNull();
  });
});
