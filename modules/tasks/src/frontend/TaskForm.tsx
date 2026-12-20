import { RelatedRecords } from "@mosaic/sdk/frontend";
import { EditorDialog, editorTitle } from "@mosaic/ui/components/editor-dialog";
import { EditorMark } from "@mosaic/ui/components/editor-mark";
import { ErrorNotice } from "@mosaic/ui/components/error-notice";
import { CheckSquare } from "@phosphor-icons/react";
import { Checklist } from "./Checklist.tsx";
import { TaskActions } from "./TaskActions.tsx";
import { TaskMore } from "./TaskMore.tsx";
import { TaskProperties } from "./TaskProperties.tsx";
import { TaskReminders } from "./TaskReminders.tsx";
import { TaskSourceLink } from "./TaskSourceLink.tsx";
import { type TaskFormOptions, useTaskForm } from "./useTaskForm.ts";

export type TaskFormProps = Omit<TaskFormOptions, "defaultDue"> & {
  open: boolean;
  defaultDue?: string | null;
};

export function TaskForm({ open, defaultDue = null, ...options }: TaskFormProps) {
  const { taskId, lists, t, onClose } = options;
  const form = useTaskForm({ ...options, defaultDue });
  const { task, draft, edit } = form;
  const card = task.data;
  return (
    <EditorDialog
      grows
      open={open}
      name={form.base?.title}
      onClose={onClose}
      mark={
        <EditorMark>
          <CheckSquare weight="duotone" />
        </EditorMark>
      }
      label={taskId === null ? t.newTask : t.taskCard}
      dirty={form.dirty}
      saving={form.saving}
      canSave={draft !== undefined}
      onSave={() => void form.save()}
      actions={
        card && (
          <TaskActions
            task={card}
            t={t}
            onDelete={() => void form.remove(card.id)}
            onToggle={() => void form.toggle(card)}
          />
        )
      }
    >
      {form.gone && <ErrorNotice title={t.notFound} explanation={t.notFoundWhy} />}
      {task.isError && !form.gone && (
        <ErrorNotice
          title={t.loadFailed}
          explanation={t.loadFailedWhy}
          action={t.retry}
          onAction={() => void task.refetch()}
        />
      )}
      {!draft && !task.isError && <p className="text-muted-foreground text-sm">{t.loading}</p>}
      {draft && (
        <>
          <input
            value={draft.title}
            onChange={(event) => edit({ title: event.target.value })}
            placeholder={t.addPlaceholder}
            aria-label={t.titleLabel}
            autoFocus={taskId === null}
            maxLength={300}
            className={editorTitle}
          />
          <textarea
            value={draft.notes}
            onChange={(event) => edit({ notes: event.target.value })}
            placeholder={t.notesPlaceholder}
            aria-label={t.notesLabel}
            className="placeholder:text-meta field-sizing-content max-h-60 min-h-20 w-full shrink-0 resize-none bg-transparent text-[15px] leading-relaxed outline-none"
          />
          <TaskProperties draft={draft} lists={lists} t={t} onEdit={edit} />
          {card ? (
            <>
              <Checklist task={card} t={t} onComplete={() => void form.toggle(card)} />
              {card.source && <TaskSourceLink source={card.source} dirty={form.dirty} t={t} />}
              <TaskReminders task={card} t={t} />
              <RelatedRecords entity="task" id={card.id} />
            </>
          ) : (
            <label className="text-muted-foreground flex shrink-0 flex-col gap-1.5 text-xs font-medium">
              {t.stepsLabel}
              <textarea
                value={draft.steps}
                onChange={(event) => edit({ steps: event.target.value })}
                placeholder={t.stepsPlaceholder}
                className="border-border-strong rounded-control placeholder:text-meta focus:border-ring text-foreground field-sizing-content min-h-16 w-full resize-none border border-dashed bg-transparent px-3 py-2 text-sm font-normal outline-none"
              />
            </label>
          )}
          <TaskMore task={card} draft={draft} t={t} onEdit={edit} />
          {form.problem && (
            <p role="alert" className="text-danger text-sm">
              {form.problem}
            </p>
          )}
        </>
      )}
    </EditorDialog>
  );
}
