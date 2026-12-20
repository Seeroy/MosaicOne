import { ModuleApiError, useModuleApi, useModuleQueryKey, useToast } from "@mosaic/sdk/frontend";
import { confirmDialog } from "@mosaic/ui/modals";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import type { Strings } from "./strings.ts";
import { blankDraft, changesOf, type Draft, draftOf, estimateOf, stepsOf } from "./task-draft.ts";
import {
  DeletedSchema,
  type ListInfo,
  type TaskCard,
  TaskCardSchema,
  TaskSchema,
} from "./tasks-api.ts";
import { useRefresh, useTaskChanges } from "./useTasks.ts";

const isGone = (error: unknown): boolean => error instanceof ModuleApiError && error.status === 404;

export interface TaskFormOptions {
  /** null for a task that does not exist until it is saved */
  taskId: string | null;
  lists: readonly ListInfo[];
  t: Strings;
  onClose: () => void;
  /** the day a new task starts with */
  defaultDue: string | null;
}

/** What the window of a task holds and everything it can do with it */
export function useTaskForm({ taskId, lists, t, onClose, defaultDue }: TaskFormOptions) {
  const api = useModuleApi();
  const key = useModuleQueryKey();
  const toast = useToast();
  const refresh = useRefresh();
  const { patch, change } = useTaskChanges();
  const task = useQuery({
    queryKey: key("task", taskId ?? "new"),
    queryFn: () => api.get("/task", TaskCardSchema, { id: taskId ?? "" }),
    enabled: taskId !== null,
    // a task that is gone will not come back on a retry
    retry: (count, error) => !isGone(error) && count < 3,
  });
  const [forms, setForms] = useState<{ base: Draft; draft: Draft } | null>(() =>
    taskId === null ? { base: blankDraft(defaultDue), draft: blankDraft(defaultDue) } : null,
  );
  // filled once: a tick in the checklist loads the task again and must not undo what is being typed
  if (!forms && task.data) setForms({ base: draftOf(task.data), draft: draftOf(task.data) });
  const [saving, setSaving] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const changes = forms ? changesOf(forms.base, forms.draft) : {};

  const edit = (next: Partial<Draft>): void => {
    setProblem(null);
    setForms((current) => current && { ...current, draft: { ...current.draft, ...next } });
  };

  const create = async (draft: Draft): Promise<boolean> => {
    const list = lists.find((item) => item.id === draft.listId)?.name;
    const steps = stepsOf(draft.steps);
    try {
      await api.send("POST", "/tasks", TaskSchema, {
        body: {
          title: draft.title.trim(),
          notes: draft.notes,
          dueOn: draft.dueOn,
          priority: draft.priority,
          estimateMinutes: estimateOf(draft.estimate),
          ...(list && { list }),
          ...(draft.repeat && { repeat: draft.repeat }),
          ...(steps.length > 0 && { items: steps }),
        },
      });
      await refresh();
      return true;
    } catch (error: unknown) {
      toast.fail(error);
      return false;
    }
  };

  /** writes what was changed; false when it could not */
  const store = async (): Promise<boolean> => {
    if (!forms) return false;
    const { draft } = forms;
    if (draft.title.trim() === "") {
      setProblem(t.titleRequired);
      return false;
    }
    if (estimateOf(draft.estimate) === undefined) {
      setProblem(t.estimateWrong);
      return false;
    }
    if (taskId === null) return create(draft);
    if (Object.keys(changes).length === 0) return true;
    const saved = await patch(taskId, changes);
    if (saved) setForms({ base: draft, draft });
    return saved !== null;
  };

  const save = async (): Promise<void> => {
    const writes = taskId === null || Object.keys(changes).length > 0;
    setSaving(true);
    const done = await store();
    setSaving(false);
    if (!done) return;
    // the window closes on the save, so the toast is all that tells it happened
    if (writes) toast.show(t.saved);
    onClose();
  };

  // what was typed is kept before the tick, so completing a task never loses an edit
  const toggle = async (current: TaskCard): Promise<void> => {
    if (!(await store())) return;
    await change(
      current.id,
      { done: !current.done },
      { done: current.done },
      current.done ? t.reopened : current.repeat === null ? t.completed : t.completedRepeat,
    );
  };

  const remove = async (id: string): Promise<void> => {
    if (!(await confirmDialog({ title: t.confirmDelete, destructive: true }))) return;
    onClose();
    try {
      await api.send("DELETE", "/task", DeletedSchema, { query: { id } });
      toast.show(t.deleted);
    } catch (error: unknown) {
      toast.fail(error);
    }
    await refresh();
  };

  return {
    task,
    gone: task.isError && isGone(task.error),
    base: forms?.base,
    draft: forms?.draft,
    dirty: forms !== null && (Object.keys(changes).length > 0 || forms.draft.steps !== ""),
    saving,
    problem,
    edit,
    save,
    toggle,
    remove,
  };
}
