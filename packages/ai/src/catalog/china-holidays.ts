// DeepSeek bills these days off peak; update yearly from the November State Council notice
const HOLIDAYS: Record<number, ReadonlyArray<readonly [string, string]>> = {
  2026: [
    ["01-01", "01-03"],
    ["02-15", "02-23"],
    ["04-04", "04-06"],
    ["05-01", "05-05"],
    ["06-19", "06-21"],
    ["09-25", "09-27"],
    ["10-01", "10-07"],
  ],
};

const shanghai = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Shanghai",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** A holiday is decided by the calendar date in Beijing */
export function isChinaHoliday(date: Date): boolean {
  const [year, month, day] = shanghai.format(date).split("-");
  const ranges = HOLIDAYS[Number(year)];
  if (!ranges) return false;
  const key = `${month}-${day}`;
  return ranges.some(([from, to]) => key >= from && key <= to);
}
