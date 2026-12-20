"use client";

import { useUiTexts } from "@mosaic/ui/components/ui-texts";
import { Button } from "@mosaic/ui/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@mosaic/ui/components/ui/dialog";
import { Input } from "@mosaic/ui/components/ui/input";
import { useId, useState } from "react";
import type { ModalComponentProps } from "./define-modal.tsx";

export interface PromptOptions {
  title: string;
  label: string;
  initialValue?: string;
  placeholder?: string;
  confirmLabel?: string;
}

export function PromptDialog({
  modal,
  title,
  label,
  initialValue = "",
  placeholder,
  confirmLabel,
}: ModalComponentProps<PromptOptions, string>) {
  const texts = useUiTexts();
  const [value, setValue] = useState(initialValue);
  const id = useId();
  return (
    <Dialog {...modal.rootProps}>
      <DialogContent>
        <form
          className="grid gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (value.trim() !== "") modal.close(value.trim());
          }}
        >
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
          </DialogHeader>
          <label htmlFor={id} className="text-muted-foreground -mb-2 text-xs font-medium">
            {label}
          </label>
          <Input
            id={id}
            autoFocus
            value={value}
            placeholder={placeholder}
            onChange={(event) => setValue(event.target.value)}
          />
          <DialogFooter>
            <Button type="button" onClick={() => modal.close(null)}>
              {texts.cancel}
            </Button>
            <Button type="submit" variant="primary" disabled={value.trim() === ""}>
              {confirmLabel ?? texts.save}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
