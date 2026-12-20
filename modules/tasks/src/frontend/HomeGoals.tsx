import { useNavigate } from "@mosaic/sdk/frontend";
import { useMemo } from "react";
import { GoalsCard } from "./GoalsCard.tsx";
import { HomePlan } from "./HomePlan.tsx";
import { strings } from "./strings.ts";

export function HomeGoals({ date }: { date?: string }) {
  const t = useMemo(() => strings(), []);
  const navigate = useNavigate();
  return (
    <div className="flex flex-col gap-3">
      <GoalsCard t={t} date={date} bare compact onOpen={() => navigate("/m/tasks")} />
      <HomePlan date={date} />
    </div>
  );
}
