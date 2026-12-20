import { useModuleApi, useModuleQueryKey, useToast } from "@mosaic/sdk/frontend";
import { useQueryClient } from "@tanstack/react-query";
import { useCallback } from "react";
import { SharedDeletedSchema, SharedEditedSchema, type SharedTask } from "./shared-api.ts";

export interface SharedPatch {
  title?: string;
  notes?: string;
  dueOn?: string | null;
  priority?: number;
  done?: boolean;
}

/** What an editor of a shared list does in it; every answer draws the list again, a refused one says why */
export function useSharedChanges(listId: string) {
  const api = useModuleApi();
  const toast = useToast();
  const client = useQueryClient();
  const key = useModuleQueryKey();
  const refresh = useCallback(
    () => client.invalidateQueries({ queryKey: key("shared") }),
    [client, key],
  );

  const add = useCallback(
    async (title: string): Promise<boolean> => {
      try {
        await api.send("POST", "/shared/task", SharedEditedSchema, {
          query: { list: listId },
          body: { title },
        });
        return true;
      } catch (error: unknown) {
        toast.fail(error);
        return false;
      } finally {
        await refresh();
      }
    },
    [api, toast, refresh, listId],
  );

  const patch = useCallback(
    async (id: string, body: SharedPatch): Promise<SharedTask | null> => {
      try {
        return await api.send("PATCH", "/shared/task", SharedEditedSchema, {
          query: { list: listId, id },
          body,
        });
      } catch (error: unknown) {
        toast.fail(error);
        return null;
      } finally {
        await refresh();
      }
    },
    [api, toast, refresh, listId],
  );

  const remove = useCallback(
    async (id: string): Promise<boolean> => {
      try {
        await api.send("DELETE", "/shared/task", SharedDeletedSchema, {
          query: { list: listId, id },
        });
        return true;
      } catch (error: unknown) {
        toast.fail(error);
        return false;
      } finally {
        await refresh();
      }
    },
    [api, toast, refresh, listId],
  );

  return { add, patch, remove };
}
