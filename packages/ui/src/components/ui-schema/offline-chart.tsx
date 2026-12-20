import { Sparkline } from "./charts.tsx";
import type { ChartPictureProps } from "./chart-picture.tsx";

/** without the network the chart library may not come, the numbers still draw a line */
export function OfflineChart({ data, label }: ChartPictureProps) {
  return <Sparkline values={data.map((point) => point.value)} label={label} />;
}
