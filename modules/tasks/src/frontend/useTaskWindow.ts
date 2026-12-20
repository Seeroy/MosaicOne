import { useLinkedItem, useModuleApi, useModuleQueryKey } from "@mosaic/sdk/frontend";
import { growClose, growOpen } from "@mosaic/ui/lib/grow";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState } from "react";
import { TaskCardSchema } from "./tasks-api.ts";

export interface TaskWindow {
  /** the task in the window, "new" for one being made, null while it is closed */
  opened: string | null;
  open: (id: string) => void;
  close: () => void;
}

/** `/m/tasks/<id>` is where a reminder, the calendar or the chat lead; a row opens above its own tab */
export function useTaskWindow(address: string, linked: string | undefined): TaskWindow {
  const api = useModuleApi();
  const item = useLinkedItem(address, linked);
  const [creating, setCreating] = useState(false);
  // it trails the address so the row can grow into the window and back
  const [shown, setShown] = useState<string | null>(null);
  const shownRef = useRef(shown);
  shownRef.current = shown;
  const queryClient = useQueryClient();
  const key = useModuleQueryKey();
  useEffect(() => {
    const id = item.id;
    if (id === undefined) {
      const current = shownRef.current;
      if (current !== null) growClose(`task-${current}`, () => setShown(null));
      return;
    }
    let gone = false;
    // the window grows to its real size, so the task is asked for first
    const load = async (): Promise<void> => {
      await queryClient.prefetchQuery({
        queryKey: key("task", id),
        queryFn: () => api.get("/task", TaskCardSchema, { id }),
        retry: false,
      });
      if (!gone) growOpen(`task-${id}`, () => setShown(id));
    };
    void load();
    return () => {
      gone = true;
    };
  }, [api, item.id, key, queryClient]);
  return {
    opened: creating ? "new" : shown,
    open: (id) => {
      if (id === "new") setCreating(true);
      else item.open(id);
    },
    close: () => {
      if (creating) setCreating(false);
      else item.close();
    },
  };
}
