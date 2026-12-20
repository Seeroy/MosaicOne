export {
  defineModal,
  type ModalComponentProps,
  type ModalControls,
  type ModalHandle,
} from "./define-modal.tsx";
export type { ConfirmOptions } from "./ConfirmDialog.tsx";
export { confirmDialog, promptDialog } from "./dialogs.tsx";
export type { PromptOptions } from "./PromptDialog.tsx";
export { ModalRoot } from "./ModalRoot.tsx";
export { closeAllModals } from "./store.ts";
