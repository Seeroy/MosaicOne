"use client";

import {
  createRecordLinkMutation,
  deleteRecordLinkMutation,
  type LinkedRecord,
  listRecordLinksQueryKey,
  type RecordRef,
} from "@mosaic/api-client";
import { ArrowUUpLeft } from "@phosphor-icons/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { QUIET_SUCCESS } from "@/shared/api/mutation-feedback";
import { toastStore } from "@/shared/toast/toast-store";

/** Unlinking acts at once; a record that is still there can be linked back from the toast */
export function useUnlink(record: RecordRef): (item: LinkedRecord) => void {
  const t = useTranslations("links");
  const queryClient = useQueryClient();
  const changed = () =>
    queryClient.invalidateQueries({ queryKey: listRecordLinksQueryKey({ query: record }) });
  const restore = useMutation({
    ...createRecordLinkMutation(),
    meta: QUIET_SUCCESS,
    onSettled: changed,
  });
  const remove = useMutation({
    ...deleteRecordLinkMutation(),
    meta: QUIET_SUCCESS,
    onSettled: changed,
  });
  return (item) =>
    remove.mutate(
      { path: { id: item.linkId } },
      {
        onSuccess: () => {
          const other = { type: item.type, id: item.id };
          toastStore.show(
            t("unlinked"),
            item.state === "ok"
              ? {
                  label: t("undo"),
                  icon: ArrowUUpLeft,
                  onClick: () => restore.mutate({ body: { from: record, to: other } }),
                }
              : undefined,
          );
        },
      },
    );
}
