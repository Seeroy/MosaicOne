import { ModuleApiError, useModuleApi, useModuleQueryKey } from "@mosaic/sdk/frontend";
import { useQuery } from "@tanstack/react-query";
import { SharedNoteSchema, SharedNotesSchema } from "./shared-api.ts";

/** the notes others opened to the user; empty when none, and for an entry that may open nothing */
export function useSharedNotes() {
  const api = useModuleApi();
  const key = useModuleQueryKey();
  return useQuery({
    queryKey: key("shared"),
    queryFn: () => api.get("/shared", SharedNotesSchema),
  });
}

/** one shared note; `null` once it is not shared any more, which is not an error of the screen */
export function useSharedNote(id: string | undefined) {
  const api = useModuleApi();
  const key = useModuleQueryKey();
  return useQuery({
    queryKey: key("shared", "note", id),
    enabled: id !== undefined,
    retry: false,
    queryFn: async () => {
      try {
        return await api.get("/shared/note", SharedNoteSchema, { id: id ?? "" });
      } catch (error: unknown) {
        if (error instanceof ModuleApiError && error.status === 404) return null;
        throw error;
      }
    },
  });
}
