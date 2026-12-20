import { useAction, useModuleQueryKey } from "@mosaic/sdk/frontend";
import { Button } from "@mosaic/ui/components/ui/button";
import { PushPin } from "@phosphor-icons/react";
import { useQueryClient } from "@tanstack/react-query";
import { useGoals } from "./useGoals.ts";
import type { Strings } from "./strings.ts";

/** "Make it a goal of the day" on the card of a task, and the way back */
export function GoalButton({ taskId, t }: { taskId: string; t: Strings }) {
  const goals = useGoals();
  const { run, busy } = useAction();
  const client = useQueryClient();
  const key = useModuleQueryKey();
  if (!goals.data) return null;
  const isGoal = goals.data.goals.some((goal) => goal.id === taskId);

  const toggle = async (): Promise<void> => {
    await run({
      tool: "tasks.set_goals",
      input: { date: goals.data.date, [isGoal ? "remove" : "pin"]: [taskId] },
    });
    await client.invalidateQueries({ queryKey: key() });
  };

  return (
    <Button size="sm" variant="ghost" disabled={busy} onClick={() => void toggle()}>
      <PushPin weight={isGoal ? "fill" : "regular"} />
      {isGoal ? t["goals.remove"] : t["goals.pin"]}
    </Button>
  );
}
