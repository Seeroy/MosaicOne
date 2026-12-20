import { Timer } from "@phosphor-icons/react";
import { Metric } from "@mosaic/ui/components/metric";
import { useMemo } from "react";
import { strings } from "./strings.ts";
import { useFocus } from "./useFocus.ts";

/** The slot `home.metrics`: the minutes of focus today in the strip of numbers of the main screen */
export function HomeFocusMetric() {
  const t = useMemo(() => strings(), []);
  const { minutes } = useFocus();
  // a day without focus has nothing to show in the strip
  if (!minutes || minutes.today === 0) return null;
  return (
    <Metric label={t["focus.metric"]} value={String(minutes.today)} color="tasks" icon={Timer} />
  );
}
