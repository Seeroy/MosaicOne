import { Button } from "@mosaic/ui/components/ui/button";
import { Timer } from "@phosphor-icons/react";
import type { Strings } from "./strings.ts";
import { useFocus } from "./useFocus.ts";

/** a round of 25 minutes, or the estimate when it is shorter than four hours */
export function FocusButton({
  taskId,
  minutes,
  t,
}: {
  taskId: string;
  minutes: number | null;
  t: Strings;
}) {
  const { active, act, busy, loaded } = useFocus();
  if (!loaded || active) return null;
  const length = minutes === null ? 25 : Math.min(240, minutes);
  return (
    <Button
      size="sm"
      variant="ghost"
      disabled={busy}
      onClick={() => void act("tasks.focus_start", { taskId, minutes: length })}
    >
      <Timer weight="duotone" />
      {t["focus.title"]} {length} {t["focus.min"]}
    </Button>
  );
}
