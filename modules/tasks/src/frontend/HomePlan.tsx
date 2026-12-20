import { useNavigate } from "@mosaic/sdk/frontend";
import { Button } from "@mosaic/ui/components/ui/button";
import { ArrowSquareOut, CalendarCheck, CalendarPlus } from "@phosphor-icons/react";
import { useMemo, useState } from "react";
import { usePlanState } from "./plan-api.ts";
import { PlanDialog } from "./PlanDialog.tsx";
import { strings } from "./strings.ts";

/** The way to lay the day out, or the plan it already has */
export function HomePlan({ date }: { date?: string | undefined }) {
  const t = useMemo(() => strings(), []);
  const navigate = useNavigate();
  const state = usePlanState(date);
  const [planning, setPlanning] = useState<string | null>(null);
  if (!state.data) return null;
  const { blocks, today } = state.data;
  const shown = state.data.date;
  const last = blocks.at(-1);
  return (
    <div className="flex flex-wrap items-center gap-2">
      {last ? (
        <>
          <p className="flex items-center gap-2 text-sm">
            <CalendarCheck
              weight="duotone"
              className="text-accent-text size-4"
              aria-hidden="true"
            />
            {t["plan.title"]}: {t["plan.blocks"]} {blocks.length} · {t["plan.until"]} {last.end}
          </p>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => navigate(`/calendar?view=day&date=${shown}`)}
          >
            <ArrowSquareOut weight="bold" aria-hidden="true" />
            {t["plan.open"]}
          </Button>
        </>
      ) : (
        <Button size="sm" disabled={shown < today} onClick={() => setPlanning(shown)}>
          <CalendarPlus weight="bold" />
          {t["plan.lay"]}
        </Button>
      )}
      <PlanDialog date={planning} t={t} onClose={() => setPlanning(null)} />
    </div>
  );
}
