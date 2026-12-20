import { useLastOpened } from "@mosaic/sdk/frontend";
import { TaskForm, type TaskFormProps } from "./TaskForm.tsx";

/** The window of one task, or of a new one with `id` "new"; closed while `id` is null */
export function TaskDialog({
  id,
  ...props
}: Omit<TaskFormProps, "open" | "taskId"> & { id: string | null }) {
  const shown = useLastOpened(id);
  if (!shown) return null;
  return (
    <TaskForm
      key={shown.opening}
      open={id !== null}
      taskId={shown.value === "new" ? null : shown.value}
      {...props}
    />
  );
}
