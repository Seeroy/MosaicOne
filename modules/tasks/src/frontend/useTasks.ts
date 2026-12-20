import { useModuleApi, useModuleQueryKey, useToast } from "@mosaic/sdk/frontend";
import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import type { z } from "zod";
import type { PatchBody } from "../backend/schemas.ts";
import {
  localToday,
  type Task,
  TaskListResponseSchema,
  TaskSchema,
  type TaskView,
} from "./tasks-api.ts";

export function useTaskList(view: TaskView, query: string) {
  const api = useModuleApi();
  const key = useModuleQueryKey();
  const today = localToday();
  return useQuery({
    queryKey: key("tasks", view, query, today),
    queryFn: () =>
      api.get("/tasks", TaskListResponseSchema, {
        view,
        today,
        ...(query !== "" && { q: query }),
      }),
    placeholderData: keepPreviousData,
  });
}

/** Asks every query of the module again: a change of one task shows in lists, boards and counters alike */
export function useRefresh(): () => Promise<void> {
  const client = useQueryClient();
  const key = useModuleQueryKey();
  return useCallback(() => client.invalidateQueries({ queryKey: key() }), [client, key]);
}

export type TaskPatch = z.input<typeof PatchBody>;

/** Changes of a task from the screens; a tick and a drag come with "Undo", typed text saves quietly */
export function useTaskChanges() {
  const api = useModuleApi();
  const toast = useToast();
  const refresh = useRefresh();

  const patch = useCallback(
    async (id: string, body: TaskPatch): Promise<Task | null> => {
      try {
        return await api.send("PATCH", "/task", TaskSchema, { query: { id }, body });
      } catch (error: unknown) {
        toast.fail(error);
        return null;
      } finally {
        await refresh();
      }
    },
    [api, toast, refresh],
  );

  const change = useCallback(
    async (id: string, body: TaskPatch, back: TaskPatch, message: string): Promise<void> => {
      if (await patch(id, body)) toast.show(message, { undo: () => void patch(id, back) });
    },
    [patch, toast],
  );

  return { patch, change };
}
