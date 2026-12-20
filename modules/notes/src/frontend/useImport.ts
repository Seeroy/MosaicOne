import { useModuleApi, useModuleQueryKey } from "@mosaic/sdk/frontend";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { type ImportSource, MAX_FILE_BYTES } from "../import-codes.ts";
import {
  AcceptedSchema,
  ImportDetailSchema,
  type ImportFailure,
  ImportListSchema,
  failureOf,
  upload,
} from "./import-api.ts";
import { DeletedSchema } from "./notes-api.ts";

const POLL_MS = 1_500;

/** The state of an import lives in the hub, so a closed window comes back to the same step */
export function useImport(onImported: (() => void) | undefined) {
  const api = useModuleApi();
  const key = useModuleQueryKey();
  const [watched, setWatched] = useState<string | null>(null);
  const [dismissed, setDismissed] = useState<string | null>(null);
  const [percent, setPercent] = useState<number | null>(null);
  const [failure, setFailure] = useState<ImportFailure | null>(null);

  const list = useQuery({
    queryKey: key("imports"),
    queryFn: () => api.get("/imports", ImportListSchema),
  });
  // an import left half way is picked up again
  const unfinished = list.data?.imports.find(
    (item) => item.status === "queued" || item.status === "ready" || item.status === "applying",
  );
  const current = watched ?? (unfinished?.id === dismissed ? null : (unfinished?.id ?? null));

  const detail = useQuery({
    queryKey: key("import", current),
    queryFn: () => api.get("/imports/one", ImportDetailSchema, { id: current ?? "" }),
    enabled: current !== null,
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      return status === "queued" || status === "applying" ? POLL_MS : false;
    },
  });
  const job = current === null ? null : (detail.data ?? null);

  const finished = job?.status === "done" ? job.id : null;
  useEffect(() => {
    if (finished !== null) onImported?.();
    // told once per finished import, whatever the parent passes on its next render
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finished]);

  const reset = (): void => {
    setDismissed(current);
    setWatched(null);
    setPercent(null);
    setFailure(null);
  };

  const attempt = async (work: () => Promise<unknown>): Promise<void> => {
    try {
      await work();
    } catch (error: unknown) {
      setPercent(null);
      setFailure(failureOf(error));
    }
  };

  const send = (source: ImportSource, file: File): void => {
    if (file.size > MAX_FILE_BYTES) {
      setFailure("NOTES_IMPORT_TOO_LARGE");
      return;
    }
    if (file.size === 0) {
      setFailure("NOTES_IMPORT_UNREADABLE");
      return;
    }
    setPercent(0);
    void attempt(async () => {
      setWatched(await upload(api, source, file, setPercent));
      setPercent(null);
      await list.refetch();
    });
  };

  const apply = (id: string): void => {
    void attempt(async () => {
      await api.send("POST", "/imports/apply", AcceptedSchema, { query: { id } });
      setWatched(id);
      await detail.refetch();
    });
  };

  const cancel = (id: string): void => {
    void attempt(async () => {
      await api.send("DELETE", "/imports/one", DeletedSchema, { query: { id } });
      reset();
      await list.refetch();
    });
  };

  const reload = (): void => void Promise.all([list.refetch(), detail.refetch()]);

  return {
    job,
    failure,
    unreachable: detail.isError || list.isError,
    percent,
    reading: current !== null && !job,
    send,
    apply,
    cancel,
    reset,
    reload,
  };
}
