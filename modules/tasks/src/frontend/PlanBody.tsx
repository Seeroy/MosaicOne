import { ErrorNotice } from "@mosaic/ui/components/error-notice";
import { Button } from "@mosaic/ui/components/ui/button";
import { CalendarBlank, Check } from "@phosphor-icons/react";
import { PlanBlocks } from "./PlanBlocks.tsx";
import { PlanUnplaced } from "./PlanUnplaced.tsx";
import type { Strings } from "./strings.ts";
import { useDayPlan } from "./useDayPlan.ts";

export function PlanBody({ date, t, onClose }: { date: string; t: Strings; onClose: () => void }) {
  const { plan, failed, busy, lay, move, accept, postpone } = useDayPlan(date, onClose);

  if (failed)
    return (
      <ErrorNotice
        title={t["plan.failed"]}
        explanation={t["plan.failedWhy"]}
        action={t.retry}
        onAction={() => void lay()}
      />
    );
  if (!plan) return <p className="text-muted-foreground py-6 text-sm">{t.loading}</p>;

  return (
    <div className="flex flex-col gap-4">
      {plan.blocks.length === 0 ? (
        <p className="text-muted-foreground text-sm">{t["plan.empty"]}</p>
      ) : (
        <PlanBlocks blocks={plan.blocks} busy={busy} t={t} onMove={move} />
      )}

      {plan.busy.length > 0 && (
        <p className="text-muted-foreground flex items-start gap-1.5 text-xs">
          <CalendarBlank weight="duotone" className="size-4 shrink-0" aria-hidden="true" />
          {t["plan.around"]}:{" "}
          {plan.busy.map((event) => `${event.start}–${event.end} ${event.title}`).join(", ")}
        </p>
      )}

      {plan.unplaced.length > 0 && (
        <PlanUnplaced
          tasks={plan.unplaced}
          date={date}
          busy={busy}
          t={t}
          onPostpone={(taskId, dueOn) => void postpone(taskId, dueOn)}
        />
      )}

      <div className="flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose}>
          {t["plan.cancel"]}
        </Button>
        <Button
          variant="primary"
          disabled={busy || plan.blocks.length === 0}
          onClick={() => void accept()}
        >
          <Check weight="bold" aria-hidden="true" />
          {t["plan.accept"]}
        </Button>
      </div>
    </div>
  );
}
