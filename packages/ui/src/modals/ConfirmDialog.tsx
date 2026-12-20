"use client";

import { useUiTexts } from "@mosaic/ui/components/ui-texts";
import { Button } from "@mosaic/ui/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@mosaic/ui/components/ui/dialog";
import { Question, Warning } from "@phosphor-icons/react";
import type { ModalComponentProps } from "./define-modal.tsx";

export interface ConfirmOptions {
  title: string;
  description?: string;
  /** says what the button does, a plain confirm word otherwise */
  confirmLabel?: string;
  destructive?: boolean;
}

export function ConfirmDialog({
  modal,
  title,
  description,
  confirmLabel,
  destructive = false,
}: ModalComponentProps<ConfirmOptions, true>) {
  const texts = useUiTexts();
  const Glyph = destructive ? Warning : Question;
  return (
    <Dialog {...modal.rootProps} disablePointerDismissal>
      <DialogContent role="alertdialog" showCloseButton={false}>
        <DialogHeader>
          <Glyph
            weight="duotone"
            className={destructive ? "text-danger size-7" : "text-accent-text size-7"}
            aria-hidden="true"
          />
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        <DialogFooter>
          {/* the safe answer takes the focus when the other one destroys something */}
          <Button autoFocus={destructive} onClick={() => modal.close(null)}>
            {texts.cancel}
          </Button>
          <Button
            autoFocus={!destructive}
            variant={destructive ? "destructive" : "primary"}
            onClick={() => modal.close(true)}
          >
            {confirmLabel ?? (destructive ? texts.delete : texts.confirm)}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
