"use client";

import { useSyncExternalStore } from "react";
import { type Toast, toastStore } from "./toast-store.ts";

export const useToasts = (): readonly Toast[] =>
  useSyncExternalStore(toastStore.subscribe, toastStore.snapshot, toastStore.snapshot);

export function useToast(): Pick<typeof toastStore, "show" | "fail" | "dismiss"> {
  return { show: toastStore.show, fail: toastStore.fail, dismiss: toastStore.dismiss };
}
