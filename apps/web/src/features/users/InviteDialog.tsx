"use client";

import { Dialog, DialogContent } from "@mosaic/ui/components/ui/dialog";
import { InviteDialogBody } from "./InviteDialogBody";

export function InviteDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent className="flex max-h-[90dvh] flex-col gap-4 overflow-y-auto sm:max-w-xl">
        {/* mounted only while open, so the links of the last one are gone */}
        {open && <InviteDialogBody onClose={onClose} />}
      </DialogContent>
    </Dialog>
  );
}
