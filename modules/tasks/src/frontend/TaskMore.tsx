import { Disclosure } from "@mosaic/ui/components/disclosure";
import { SelectField } from "@mosaic/ui/components/select-field";
import { Input } from "@mosaic/ui/components/ui/input";
import { Repeat } from "@phosphor-icons/react";
import { FocusButton } from "./FocusButton.tsx";
import { GoalButton } from "./GoalButton.tsx";
import { NO_REPEAT, repeatOptions } from "./repeat-options.ts";
import type { Strings } from "./strings.ts";
import type { Draft } from "./task-draft.ts";
import type { TaskCard } from "./tasks-api.ts";

/** What a task rarely needs: the repeat, the estimate, the goal of the day and focus */
export function TaskMore({
  task,
  draft,
  t,
  onEdit,
}: {
  task: TaskCard | undefined;
  draft: Draft;
  t: Strings;
  onEdit: (next: Partial<Draft>) => void;
}) {
  return (
    <Disclosure
      title={t.more}
      defaultOpen={draft.repeat !== null}
      className="border-border shrink-0 border-t pt-3"
      titleClassName="text-muted-foreground text-sm font-medium"
      contentClassName="p-0.5 pt-3"
    >
      <div className="flex flex-wrap items-center gap-2">
        <SelectField
          className="w-auto min-w-44"
          aria-label={t.repeatLabel}
          icon={Repeat}
          placeholder={t.repeatNone}
          options={repeatOptions(task, t)}
          value={draft.repeat ?? NO_REPEAT}
          onValueChange={(value) => onEdit({ repeat: value === NO_REPEAT ? null : value })}
        />
        <Input
          type="number"
          min={1}
          max={1440}
          inputMode="numeric"
          aria-label={t.estimateLabel}
          placeholder={t.estimateLabel}
          className="w-40 font-mono"
          value={draft.estimate}
          onChange={(event) => onEdit({ estimate: event.target.value })}
        />
        {task && !task.done && (
          <>
            <GoalButton taskId={task.id} t={t} />
            <FocusButton taskId={task.id} minutes={task.estimateMinutes} t={t} />
          </>
        )}
      </div>
    </Disclosure>
  );
}
