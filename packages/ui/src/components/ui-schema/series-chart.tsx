"use client";

import { lazy, Suspense } from "react";
import { chartSummary } from "./charts.tsx";
import { OfflineChart } from "./offline-chart.tsx";
import { CHART_HEIGHT, chartPoints, formatValue } from "./series.ts";

const Picture = lazy(() =>
  import("./chart-picture.tsx").then(
    (module) => ({ default: module.ChartPicture }),
    () => ({ default: OfflineChart }),
  ),
);

/** the accent is faint on white, so the highest and last values are written out and all are in a table */
export function SeriesChart({
  kind,
  values,
  labels,
  label,
  unit,
  locale,
}: {
  kind: "bar" | "line" | "area";
  values: readonly number[];
  labels?: readonly string[] | undefined;
  label?: string | undefined;
  unit?: string | undefined;
  locale: string;
}) {
  if (values.length === 0) return null;
  const data = chartPoints(values, labels);
  const write = (value: unknown): string =>
    typeof value === "number" ? formatValue(value, unit, locale) : "";
  return (
    <div role="group" aria-label={chartSummary(values, label)} className="w-full">
      {/* not hidden: the keyboard reaches the points and the tooltip reads them out */}
      <div style={{ height: CHART_HEIGHT }}>
        <Suspense>
          <Picture
            kind={kind}
            data={data}
            named={labels !== undefined}
            label={label}
            write={write}
            locale={locale}
          />
        </Suspense>
      </div>
      <table className="sr-only">
        {label && <caption>{label}</caption>}
        <tbody>
          {data.map((point) => (
            <tr key={point.index}>
              <th scope="row">{point.name}</th>
              <td>{write(point.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
