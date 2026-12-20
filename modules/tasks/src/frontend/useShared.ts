import { ModuleApiError, useModuleApi, useModuleQueryKey } from "@mosaic/sdk/frontend";
import { useQuery } from "@tanstack/react-query";
import { SharedListOfTasksSchema, SharedListsSchema } from "./shared-api.ts";

/** the lists others opened to the user; empty when none, and for an entry that may open nothing */
export function useSharedLists() {
  const api = useModuleApi();
  const key = useModuleQueryKey();
  return useQuery({
    queryKey: key("shared"),
    queryFn: () => api.get("/shared", SharedListsSchema),
  });
}

/** one shared list; `null` once it is not shared any more, which is not an error of the screen */
export function useSharedList(id: string | undefined) {
  const api = useModuleApi();
  const key = useModuleQueryKey();
  return useQuery({
    queryKey: key("shared", "list", id),
    enabled: id !== undefined,
    retry: false,
    queryFn: async () => {
      try {
        return await api.get("/shared/list", SharedListOfTasksSchema, { id: id ?? "" });
      } catch (error: unknown) {
        if (error instanceof ModuleApiError && error.status === 404) return null;
        throw error;
      }
    },
  });
}
