"use client";

import { Dialog, DialogContent } from "@mosaic/ui/components/ui/dialog";
import { CreateKeyForm } from "./CreateKeyForm";

export function CreateKeyDialog({
  open,
  onClose,
  onCreated,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (secret: string) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="flex max-h-[90dvh] flex-col gap-0 p-0 sm:max-w-2xl">
        {/* mounted only while open, so each key starts empty */}
        {open && <CreateKeyForm onClose={onClose} onCreated={onCreated} />}
      </DialogContent>
    </Dialog>
  );
}
