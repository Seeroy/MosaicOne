/** Weekday days off in Russia: Labour Code article 112 plus the yearly transfer decree; unlisted years have none */
export const PRODUCTION_CALENDAR: Readonly<Record<string, readonly string[]>> = {
  // decree of 24.09.2025 N 1466, https://www.consultant.ru/document/cons_doc_LAW_515170/
  "2026": [
    "01-01",
    "01-02",
    "01-05",
    "01-06",
    "01-07",
    "01-08",
    "01-09",
    "02-23",
    "03-09",
    "05-01",
    "05-11",
    "06-12",
    "11-04",
    "12-31",
  ],
  // decree of 17.09.2026 N 1187, https://www.consultant.ru/document/cons_doc_LAW_544706/
  "2027": [
    "01-01",
    "01-04",
    "01-05",
    "01-06",
    "01-07",
    "01-08",
    "02-22",
    "02-23",
    "03-08",
    "05-03",
    "05-10",
    "06-14",
    "11-04",
    "11-05",
    "12-31",
  ],
};

/** `date` is `YYYY-MM-DD` */
export const isDayOff = (date: string): boolean =>
  PRODUCTION_CALENDAR[date.slice(0, 4)]?.includes(date.slice(5, 10)) ?? false;
