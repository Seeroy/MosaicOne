import type { Tone } from "@mosaic/renderer";
import { ChartReadout } from "@mosaic/ui/components/chart-readout";
import { cn } from "@mosaic/ui/lib/utils";
import { formatValue } from "./series.ts";
import { TONE_VAR } from "./tone.ts";

const WIDTH = 100;
const HEIGHT = 40;
const PAD = 2;

function bounds(values: readonly number[]): { min: number; span: number } {
  const min = Math.min(...values);
  const max = Math.max(...values);
  return { min, span: max - min === 0 ? 1 : max - min };
}

/** one value sits in the middle, a flat series on the middle line */
export function linePoints(values: readonly number[]): Array<[number, number]> {
  if (values.length === 0) return [];
  const { min, span } = bounds(values);
  const usable = HEIGHT - PAD * 2;
  return values.map((value, index) => [
    values.length === 1 ? WIDTH / 2 : (index / (values.length - 1)) * WIDTH,
    values.every((v) => v === values[0])
      ? HEIGHT / 2
      : HEIGHT - PAD - ((value - min) / span) * usable,
  ]);
}

/** Summary an assistive technology reads instead of the picture */
export function chartSummary(values: readonly number[], label: string | undefined): string {
  if (values.length === 0) return label ?? "";
  const last = values[values.length - 1];
  const parts = [`min ${Math.min(...values)}`, `max ${Math.max(...values)}`, `last ${last}`];
  return label ? `${label}: ${parts.join(", ")}` : parts.join(", ");
}

/** a bare line without axes, other kinds are drawn by `SeriesChart` */
export function Sparkline({
  values,
  label,
  tone = "acc",
  locale = "ru",
}: {
  values: readonly number[];
  label?: string | undefined;
  tone?: Tone;
  locale?: string | undefined;
}) {
  if (values.length === 0) return null;
  const points = linePoints(values);
  const path = points
    .map(([x, y], i) => `${i === 0 ? "M" : "L"}${x.toFixed(2)} ${y.toFixed(2)}`)
    .join(" ");
  const summary = chartSummary(values, label);
  const marks = values.map((value, index) => ({
    key: String(index),
    said: formatValue(value, undefined, locale),
  }));
  return (
    <ChartReadout label={summary} marks={marks} listed={false} className="w-24 shrink-0">
      {(active) => (
        <div className="relative h-8">
          <svg
            role="img"
            aria-label={summary}
            viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
            preserveAspectRatio="none"
            className="size-full"
          >
            <path
              d={path}
              fill="none"
              stroke={TONE_VAR[tone]}
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          {points.map(([x, y], index) => (
            <span
              key={marks[index]?.key}
              aria-hidden="true"
              data-mark={marks[index]?.key}
              className={cn(
                "bg-foreground absolute size-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full",
                active !== marks[index]?.key && "opacity-0",
              )}
              style={{ left: `${x}%`, top: `${(y / HEIGHT) * 100}%` }}
            />
          ))}
        </div>
      )}
    </ChartReadout>
  );
}
