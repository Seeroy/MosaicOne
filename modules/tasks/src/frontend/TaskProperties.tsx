import { SelectField } from "@mosaic/ui/components/select-field";
import { Flag, FolderSimple } from "@phosphor-icons/react";
import { DueField } from "./DueField.tsx";
import { priorityName, type Strings } from "./strings.ts";
import type { Draft } from "./task-draft.ts";
import type { ListInfo } from "./tasks-api.ts";

const PRIORITIES = [0, 1, 2, 3] as const;
const NONE = "none";

/** The day, the list and the priority of a task */
export function TaskProperties({
  draft,
  lists,
  t,
  onEdit,
}: {
  draft: Draft;
  lists: readonly ListInfo[];
  t: Strings;
  onEdit: (next: Partial<Draft>) => void;
}) {
  return (
    <div className="flex shrink-0 flex-wrap gap-2">
      <DueField value={draft.dueOn} t={t} onChange={(dueOn) => onEdit({ dueOn })} />
      <SelectField
        className="w-auto min-w-36"
        aria-label={t.listLabel}
        icon={FolderSimple}
        placeholder={t.noList}
        options={[
          { value: NONE, label: t.noList },
          ...lists.map((list) => ({ value: list.id, label: list.name })),
        ]}
        value={draft.listId ?? NONE}
        onValueChange={(value) => onEdit({ listId: value === NONE ? null : value })}
      />
      <SelectField
        className="w-auto min-w-32"
        aria-label={t.priorityLabel}
        icon={Flag}
        options={PRIORITIES.map((value) => ({
          value: String(value),
          label: value === 0 ? t.priorityNone : priorityName(value, t),
        }))}
        value={String(draft.priority)}
        onValueChange={(value) => onEdit({ priority: Number(value) })}
      />
    </div>
  );
}
