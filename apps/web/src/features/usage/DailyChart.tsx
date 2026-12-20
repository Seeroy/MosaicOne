"use client";

import { ChartReadout } from "@mosaic/ui/components/chart-readout";
import { cn } from "@mosaic/ui/lib/utils";
import { useFormatter, useTranslations } from "next-intl";

export interface DayPoint {
  date: string;
  value: number;
}

const WIDTH = 640;
const HEIGHT = 160;
const GAP = 2;

/** Screen readers get the same numbers as the table below */
export function DailyChart({
  points,
  money,
  limit,
}: {
  points: readonly DayPoint[];
  money: (value: number) => string;
  /** a daily limit, drawn as a line */
  limit: number | null;
}) {
  const t = useTranslations("usage");
  const format = useFormatter();
  const top = Math.max(...points.map((point) => point.value), limit ?? 0, 0.01);
  const barWidth = WIDTH / Math.max(points.length, 1) - GAP;
  const y = (value: number): number => HEIGHT - (value / top) * (HEIGHT - 8);
  const day = (date: string): string =>
    format.dateTime(new Date(`${date}T12:00:00Z`), {
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    });

  return (
    <figure className="flex flex-col gap-2">
      <ChartReadout
        label={t("chartLabel")}
        marks={points.map((point) => ({
          key: point.date,
          said: `${day(point.date)}: ${money(point.value)}`,
        }))}
        listed={false}
      >
        {(active) => (
          <svg
            viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
            className="h-40 w-full"
            aria-hidden="true"
            preserveAspectRatio="none"
          >
            {points.map((point, index) => {
              const full = index === points.length - 1 || active === point.date;
              const height = Math.max(HEIGHT - y(point.value), point.value > 0 ? 2 : 0);
              return (
                <rect
                  key={point.date}
                  data-mark={point.date}
                  x={index * (barWidth + GAP)}
                  y={HEIGHT - height}
                  width={barWidth}
                  height={height}
                  rx={2}
                  className={cn("fill-chart", !full && "opacity-80")}
                />
              );
            })}
            {limit !== null && limit > 0 && (
              <line
                x1={0}
                x2={WIDTH}
                y1={y(limit)}
                y2={y(limit)}
                strokeDasharray="4 4"
                vectorEffect="non-scaling-stroke"
                className="stroke-warn"
              />
            )}
          </svg>
        )}
      </ChartReadout>
      <figcaption className="text-meta flex justify-between font-mono text-xs">
        <span>{points[0] ? day(points[0].date) : ""}</span>
        <span>{t("chartMax", { value: money(top) })}</span>
        <span>{points.at(-1) ? day(points.at(-1)?.date ?? "") : ""}</span>
      </figcaption>
      <table className="sr-only">
        <caption>{t("chartLabel")}</caption>
        <tbody>
          {points.map((point) => (
            <tr key={point.date}>
              <th scope="row">{day(point.date)}</th>
              <td>{money(point.value)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
