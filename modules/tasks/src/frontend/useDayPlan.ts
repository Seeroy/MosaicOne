import { useAction, useModuleQueryKey } from "@mosaic/sdk/frontend";
import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useRef, useState } from "react";
import { type DayPlan, DayPlanSchema } from "./plan-api.ts";
import { useRefresh } from "./useTasks.ts";

/** laid out again after every move, nothing is written until accepted */
export function useDayPlan(date: string, onAccepted: () => void) {
  const { run, busy } = useAction();
  const refresh = useRefresh();
  const client = useQueryClient();
  const key = useModuleQueryKey();
  const [plan, setPlan] = useState<DayPlan | null>(null);
  const [failed, setFailed] = useState(false);
  const runner = useRef(run);
  runner.current = run;

  const lay = useCallback(
    async (order?: readonly string[]): Promise<void> => {
      setFailed(false);
      const outcome = await runner.current({
        tool: "tasks.plan_day",
        input: { date, draft: false, ...(order && { order }) },
      });
      const parsed = outcome.status === "done" ? DayPlanSchema.safeParse(outcome.result) : null;
      if (parsed?.success) setPlan(parsed.data);
      else setFailed(true);
    },
    [date],
  );

  useEffect(() => {
    void lay();
  }, [lay]);

  const move = (taskId: string, to: number): void => {
    if (!plan) return;
    const ids = plan.blocks.map((block) => block.taskId).filter((id) => id !== taskId);
    ids.splice(Math.max(0, to), 0, taskId);
    void lay(ids);
  };

  const accept = async (): Promise<void> => {
    if (!plan) return;
    const outcome = await run({
      tool: "tasks.accept_plan",
      input: {
        date,
        blocks: plan.blocks.map(({ taskId, start, minutes }) => ({ taskId, start, minutes })),
      },
    });
    if (outcome.status !== "done") return;
    await client.invalidateQueries({ queryKey: key() });
    onAccepted();
  };

  const postpone = async (taskId: string, dueOn: string | null): Promise<void> => {
    await run({ tool: "tasks.reschedule", input: { id: taskId, dueOn } });
    await refresh();
    await lay(plan?.blocks.map((block) => block.taskId));
  };

  return { plan, failed, busy, lay, move, accept, postpone };
}
