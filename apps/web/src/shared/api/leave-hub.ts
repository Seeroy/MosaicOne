import { forgetDrafts } from "@/features/chat/draft.ts";

/** Drops unsent texts and, by a full page load, everything cached in memory */
export function leaveHub(to: "/login" | "reload"): void {
  forgetDrafts(window.localStorage);
  if (to === "reload") window.location.reload();
  else window.location.replace(to);
}
