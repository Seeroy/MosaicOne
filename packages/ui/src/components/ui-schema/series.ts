export const CHART_HEIGHT = 160;

export interface ChartPoint {
  index: number;
  /** what the axis and the table call the value; its place when the schema names none */
  name: string;
  value: number;
  /** set on the highest and the last value only: a number on every mark is noise */
  direct?: number;
}

export function chartPoints(
  values: readonly number[],
  labels: readonly string[] | undefined,
): ChartPoint[] {
  const highest = values.indexOf(Math.max(...values));
  return values.map((value, index) => ({
    index,
    name: labels?.[index] ?? String(index + 1),
    value,
    ...((index === highest || index === values.length - 1) && { direct: value }),
  }));
}

export function formatValue(value: number, unit: string | undefined, locale: string): string {
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(value);
  return unit ? `${number} ${unit}` : number;
}
