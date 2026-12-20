"use client";

import {
  listNotificationsOptions,
  listNotificationsQueryKey,
  markAllNotificationsReadMutation,
  markNotificationReadMutation,
  removeNotificationMutation,
  type Notification,
} from "@mosaic/api-client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { QUIET_SUCCESS } from "@/shared/api/mutation-feedback";

const POLL_MS = 30_000;
const NONE: Notification[] = [];

/** Polled, a reminder can arrive at any time */
export function useNotifications() {
  const queryClient = useQueryClient();
  const query = useQuery({
    ...listNotificationsOptions(),
    refetchInterval: POLL_MS,
    // poll hidden tabs too, or the title and sound never update
    refetchIntervalInBackground: true,
  });
  const refresh = (): Promise<void> =>
    queryClient.invalidateQueries({ queryKey: listNotificationsQueryKey().slice(0, 1) });
  const markRead = useMutation({
    ...markNotificationReadMutation(),
    onSuccess: refresh,
    meta: QUIET_SUCCESS,
  });
  const markAllRead = useMutation({
    ...markAllNotificationsReadMutation(),
    onSuccess: refresh,
    meta: QUIET_SUCCESS,
  });
  const remove = useMutation({
    ...removeNotificationMutation(),
    onSuccess: refresh,
    meta: QUIET_SUCCESS,
  });
  return {
    notifications: query.data?.notifications ?? NONE,
    unread: query.data?.unread ?? 0,
    loading: query.isPending,
    error: query.error,
    retry: (): void => void query.refetch(),
    markRead,
    markAllRead,
    remove,
  };
}
