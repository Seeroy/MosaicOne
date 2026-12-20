import { Button } from "@mosaic/ui/components/ui/button";
import { Card } from "@mosaic/ui/components/ui/card";
import { cn } from "@mosaic/ui/lib/utils";
import { ArrowsClockwise, Bell, Trash } from "@phosphor-icons/react";
import { ReminderActions } from "./ReminderActions.tsx";
import { whenOf } from "./reminder-when.ts";
import type { Reminder, ReminderPatch } from "./reminders-api.ts";
import type { Strings } from "./strings.ts";

export function ReminderCard({
  reminder,
  t,
  onOpen,
  onDelete,
  onChange,
}: {
  reminder: Reminder;
  t: Strings;
  onOpen: () => void;
  onDelete: () => void;
  onChange: (body: ReminderPatch) => void;
}) {
  return (
    <li>
      <Card className="gap-3 p-4">
        <div className="flex items-start gap-3">
          <span
            className="bg-accent-soft text-accent-text rounded-small grid size-9 shrink-0 place-items-center"
            aria-hidden="true"
          >
            <Bell weight="duotone" className="size-4" />
          </span>
          <button
            type="button"
            onClick={onOpen}
            className="focus-visible:ring-ring rounded-small flex min-w-0 flex-1 flex-col gap-0.5 text-left outline-none focus-visible:ring-2"
          >
            <span
              className={cn(
                "text-[15px] font-medium break-words",
                reminder.done && "text-muted-foreground line-through",
              )}
            >
              {reminder.text}
            </span>
            <span className="text-muted-foreground flex items-center gap-1.5 text-xs">
              {reminder.repeats && <ArrowsClockwise className="size-3.5" aria-hidden="true" />}
              {whenOf(reminder, t)}
            </span>
          </button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={`${t.delete}: ${reminder.text}`}
            onClick={onDelete}
          >
            <Trash />
          </Button>
        </div>
        <ReminderActions reminder={reminder} t={t} onChange={onChange} />
      </Card>
    </li>
  );
}
