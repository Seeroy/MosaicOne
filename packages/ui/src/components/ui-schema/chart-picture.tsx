"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { CHART_HEIGHT, type ChartPoint } from "./series.ts";
import { TONE_VAR } from "./tone.ts";

// text never wears the colour of the series
const TICK = { fill: "var(--meta)", fontSize: 11 };

export interface ChartPictureProps {
  kind: "bar" | "line" | "area";
  data: ChartPoint[];
  /** the axis is drawn only when the schema names the points */
  named: boolean;
  label?: string | undefined;
  write: (value: unknown) => string;
  locale: string;
}

/** loaded on demand: the chart library is heavier than all the other nodes together */
export function ChartPicture({ kind, data, named, label, write, locale }: ChartPictureProps) {
  const direct = (
    <LabelList
      dataKey="direct"
      position="top"
      formatter={write}
      style={{ fill: "var(--fg)", fontSize: 11 }}
    />
  );
  const frame = [
    <CartesianGrid key="grid" vertical={false} stroke="var(--border)" />,
    <XAxis
      key="x"
      dataKey="name"
      hide={!named}
      tick={TICK}
      tickLine={false}
      axisLine={{ stroke: "var(--border)" }}
      minTickGap={16}
    />,
    <YAxis
      key="y"
      width={40}
      tick={TICK}
      tickLine={false}
      axisLine={false}
      tickFormatter={(value: number) =>
        new Intl.NumberFormat(locale, { notation: "compact" }).format(value)
      }
    />,
    <Tooltip
      key="tip"
      cursor={kind === "bar" ? { fill: "var(--surface-warm)" } : { stroke: "var(--border-strong)" }}
      formatter={(value) => [write(value), label ?? ""]}
      separator={label ? ": " : ""}
      contentStyle={{
        background: "var(--surface-solid)",
        border: "1px solid var(--border-strong)",
        borderRadius: 12,
        fontSize: 12,
      }}
      labelStyle={{ color: "var(--meta)" }}
      itemStyle={{ color: "var(--fg)" }}
    />,
  ];
  const color = TONE_VAR.acc;
  const dot = { r: 4, stroke: "var(--surface-solid)", strokeWidth: 2 };
  const margin = { top: 18, right: 12, bottom: 0, left: 0 };
  return (
    <ResponsiveContainer
      width="100%"
      height="100%"
      initialDimension={{ width: 320, height: CHART_HEIGHT }}
    >
      {kind === "bar" ? (
        <BarChart data={data} margin={margin} barCategoryGap={2}>
          {frame}
          <Bar
            dataKey="value"
            fill={color}
            maxBarSize={24}
            radius={[4, 4, 0, 0]}
            isAnimationActive={false}
          >
            {direct}
          </Bar>
        </BarChart>
      ) : kind === "line" ? (
        <LineChart data={data} margin={margin}>
          {frame}
          <Line
            dataKey="value"
            stroke={color}
            strokeWidth={2}
            dot={false}
            activeDot={dot}
            isAnimationActive={false}
          >
            {direct}
          </Line>
        </LineChart>
      ) : (
        <AreaChart data={data} margin={margin}>
          {frame}
          <Area
            dataKey="value"
            stroke={color}
            strokeWidth={2}
            fill={color}
            fillOpacity={0.1}
            activeDot={dot}
            isAnimationActive={false}
          >
            {direct}
          </Area>
        </AreaChart>
      )}
    </ResponsiveContainer>
  );
}
