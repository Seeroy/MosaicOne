import { MutationCache } from "@tanstack/react-query";
import { toastStore } from "../toast/toast-store.ts";
import { toProblem } from "./problem.ts";

/** What the hub says by itself after a mutation; a mutation without `meta` gets both toasts */
export type MutationFeedback = {
  /** the words of the success toast, "Saved" when absent; `false` when the screen shows the result */
  success?: string | false;
  /** `false` when the screen words the refusal itself */
  error?: false;
};

declare module "@tanstack/react-query" {
  interface Register {
    mutationMeta: MutationFeedback;
  }
}

/** For switches, pickers and lists, where the result is seen but a refusal is not */
export const QUIET_SUCCESS = { success: false } as const satisfies MutationFeedback;

/** For a form that explains the refusal under itself and owes a toast for the success */
export const INLINE_ERROR = { error: false } as const satisfies MutationFeedback;

/** For a screen that words both outcomes itself, and for requests the owner did not ask for */
export const OWN_FEEDBACK = { success: false, error: false } as const satisfies MutationFeedback;

/** Heard by the cache, so it works even when the component that started the mutation is gone */
export function feedbackCache(saved: () => string): MutationCache {
  return new MutationCache({
    onSuccess: (_data, _variables, _context, mutation) => {
      const words = mutation.meta?.success;
      if (words !== false) toastStore.show(words ?? saved());
    },
    onError: (error, _variables, _context, mutation) => {
      if (mutation.meta?.error !== false) toastStore.fail(toProblem(error));
    },
  });
}
