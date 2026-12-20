import { EditorDialog, editorTitle } from "@mosaic/ui/components/editor-dialog";
import { EditorMark } from "@mosaic/ui/components/editor-mark";
import { SelectField } from "@mosaic/ui/components/select-field";
import { Button } from "@mosaic/ui/components/ui/button";
import { Tooltip } from "@mosaic/ui/components/ui/tooltip";
import { confirmDialog } from "@mosaic/ui/modals";
import { CheckSquare, Flag, Trash } from "@phosphor-icons/react";
import { useState } from "react";
import { DueField } from "./DueField.tsx";
import type { SharedTask } from "./shared-api.ts";
import { priorityName, type Strings } from "./strings.ts";
import type { SharedPatch } from "./useSharedChanges.ts";

const PRIORITIES = [0, 1, 2, 3] as const;

/** The window of one task of a shared list: its words, its day and its priority, or its deletion */
export function SharedTaskDialog({
  task,
  owner,
  t,
  onClose,
  onSave,
  onDelete,
}: {
  task: SharedTask;
  owner: string;
  t: Strings;
  onClose: () => void;
  onSave: (id: string, changes: SharedPatch) => Promise<boolean>;
  onDelete: (id: string) => Promise<boolean>;
}) {
  const [title, setTitle] = useState(task.title);
  const [notes, setNotes] = useState(task.notes);
  const [dueOn, setDueOn] = useState(task.dueOn);
  const [priority, setPriority] = useState(task.priority);
  const [saving, setSaving] = useState(false);

  const changes: SharedPatch = {
    ...(title.trim() !== task.title && { title: title.trim() }),
    ...(notes !== task.notes && { notes }),
    ...(dueOn !== task.dueOn && { dueOn }),
    ...(priority !== task.priority && { priority }),
  };
  const dirty = Object.keys(changes).length > 0;

  const save = async (): Promise<void> => {
    if (title.trim() === "") return;
    if (!dirty) return onClose();
    setSaving(true);
    const saved = await onSave(task.id, changes);
    setSaving(false);
    if (saved) onClose();
  };

  const remove = async (): Promise<void> => {
    const confirmed = await confirmDialog({
      title: t.sharedConfirmDelete.replace("{name}", owner),
      destructive: true,
    });
    if (confirmed && (await onDelete(task.id))) onClose();
  };

  return (
    <EditorDialog
      grows
      open
      name={task.title}
      onClose={onClose}
      mark={
        <EditorMark>
          <CheckSquare weight="duotone" />
        </EditorMark>
      }
      label={t.sharedTaskCard.replace("{name}", owner)}
      dirty={dirty}
      saving={saving}
      canSave={title.trim() !== ""}
      onSave={() => void save()}
      actions={
        <Tooltip content={t.delete}>
          <Button variant="ghost" size="icon" aria-label={t.delete} onClick={() => void remove()}>
            <Trash />
          </Button>
        </Tooltip>
      }
    >
      <input
        value={title}
        onChange={(event) => setTitle(event.target.value)}
        aria-label={t.titleLabel}
        maxLength={300}
        className={editorTitle}
      />
      <textarea
        value={notes}
        onChange={(event) => setNotes(event.target.value)}
        placeholder={t.notesPlaceholder}
        aria-label={t.notesLabel}
        className="placeholder:text-meta field-sizing-content max-h-60 min-h-20 w-full shrink-0 resize-none bg-transparent text-[15px] leading-relaxed outline-none"
      />
      <div className="flex shrink-0 flex-wrap gap-2">
        <DueField value={dueOn} t={t} onChange={setDueOn} />
        <SelectField
          className="w-auto min-w-32"
          aria-label={t.priorityLabel}
          icon={Flag}
          options={PRIORITIES.map((value) => ({
            value: String(value),
            label: value === 0 ? t.priorityNone : priorityName(value, t),
          }))}
          value={String(priority)}
          onValueChange={(value) => setPriority(Number(value))}
        />
      </div>
    </EditorDialog>
  );
}
