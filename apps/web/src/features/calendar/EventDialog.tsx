"use client";

import { useItemTitle } from "@mosaic/ui/lib/page-title";
import type { Calendar } from "@mosaic/api-client";
import { Dialog, DialogContent } from "@mosaic/ui/components/ui/dialog";
import type { CalendarContext } from "./useCalendar";
import { SheetHandle } from "./SheetHandle";
import { EventDialogBody } from "./EventDialogBody";
import type { EventDialogTarget } from "./event-form.ts";

export function EventDialog({
  target,
  calendars,
  context,
  onClose,
}: {
  target: EventDialogTarget | null;
  calendars: readonly Calendar[];
  context: CalendarContext;
  onClose: () => void;
}) {
  useItemTitle(target?.mode === "edit" ? target.occurrence.title : null);
  return (
    <Dialog open={target !== null} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-h-[calc(100dvh-2rem)] gap-4 overflow-y-auto max-sm:top-auto max-sm:bottom-0 max-sm:left-0 max-sm:max-h-[92dvh] max-sm:max-w-full max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-b-none sm:max-w-lg">
        <SheetHandle onClose={onClose} />
        {target && (
          <EventDialogBody
            key={
              target.mode === "edit"
                ? target.occurrence.key
                : `new:${target.date}:${target.startMin}:${target.endMin ?? ""}:${target.endDate ?? ""}`
            }
            target={target}
            calendars={calendars}
            context={context}
            onClose={onClose}
          />
        )}
      </DialogContent>
    </Dialog>
  );
}
