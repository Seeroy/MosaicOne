"use client";

import { Dialog, DialogContent } from "@mosaic/ui/components/ui/dialog";
import { SharedEventBody } from "./SharedEventBody";
import type { SharedEventTarget } from "./shared-event-target.ts";

/** An event of somebody else's calendar: read, or changed when the grant says so; the owner sees every change */
export function SharedEventDialog({
  target,
  onClose,
}: {
  target: SharedEventTarget | null;
  onClose: () => void;
}) {
  return (
    <Dialog open={target !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] gap-4 overflow-y-auto sm:max-w-lg">
        {target && (
          <SharedEventBody
            key={target.mode === "open" ? target.eventId : `new:${target.calendar.id}`}
            target={target}
            onClose={onClose}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
