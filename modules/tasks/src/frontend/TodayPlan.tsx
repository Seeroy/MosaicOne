import { useMemo } from "react";
import { PlanStrip } from "./PlanStrip.tsx";
import { strings } from "./strings.ts";

/** The slot `today.sidebar` of the calendar */
export function TodayPlan({ date }: { date?: string }) {
  const t = useMemo(() => strings(), []);
  return <PlanStrip t={t} date={date} />;
}
