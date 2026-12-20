"use client";

import { ConfirmDialog, type ConfirmOptions } from "./ConfirmDialog.tsx";
import { defineModal } from "./define-modal.tsx";
import { PromptDialog, type PromptOptions } from "./PromptDialog.tsx";

const confirmModal = defineModal<ConfirmOptions>({
  id: "ui/confirm",
  component: ConfirmDialog,
  single: false,
});

export async function confirmDialog(options: ConfirmOptions): Promise<boolean> {
  return (await confirmModal.open(options)) === true;
}

const promptModal = defineModal<PromptOptions, string>({
  id: "ui/prompt",
  component: PromptDialog,
  single: false,
});

/** Asks for one line of text; `null` when the window was dismissed */
export function promptDialog(options: PromptOptions): Promise<string | null> {
  return promptModal.open(options);
}
