import { toProblem } from "@/shared/api/problem";
import { toastStore } from "./toast-store";

/** For mutations without their own error place */
export const toastError = (error: unknown): void => {
  toastStore.fail(toProblem(error));
};
