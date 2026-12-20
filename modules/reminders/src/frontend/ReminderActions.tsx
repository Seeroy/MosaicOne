import { useNavigate } from "@mosaic/sdk/frontend";
import { Icon } from "@mosaic/ui/components/icon";
import { Button } from "@mosaic/ui/components/ui/button";
import type { Reminder, ReminderPatch } from "./reminders-api.ts";
import type { Strings } from "./strings.ts";

const SNOOZES = [
  { label: "snooze10", minutes: 10 },
  { label: "snooze60", minutes: 60 },
  { label: "snoozeDay", minutes: 1440 },
] as const;

/** What can be done with a reminder, the same in the list and in its own window */
export function ReminderActions({
  reminder,
  t,
  onChange,
}: {
  reminder: Reminder;
  t: Strings;
  onChange: (body: ReminderPatch) => void;
}) {
  const navigate = useNavigate();
  const link = reminder.link;
  return (
    <div className="flex flex-wrap gap-1">
      {!reminder.repeats && (
        <Button variant="secondary" size="sm" onClick={() => onChange({ done: !reminder.done })}>
          <Icon name={reminder.done ? "arrow-left" : "check"} />
          {reminder.done ? t.reopen : t.done}
        </Button>
      )}
      {SNOOZES.map(({ label, minutes }) => (
        <Button
          key={label}
          variant="secondary"
          size="sm"
          onClick={() => onChange({ snoozeMinutes: minutes })}
        >
          {t[label]}
        </Button>
      ))}
      {link !== null && (
        <Button variant="ghost" size="sm" onClick={() => navigate(link)}>
          <Icon name="arrow-square-out" />
          {t.openLinked}
        </Button>
      )}
    </div>
  );
}
