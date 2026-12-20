import { RelatedRecords } from "@mosaic/sdk/frontend";
import { EditorDialog, editorTitle } from "@mosaic/ui/components/editor-dialog";
import { EditorMark } from "@mosaic/ui/components/editor-mark";
import { SelectField } from "@mosaic/ui/components/select-field";
import { Button } from "@mosaic/ui/components/ui/button";
import { Input } from "@mosaic/ui/components/ui/input";
import { Tooltip } from "@mosaic/ui/components/ui/tooltip";
import { confirmDialog } from "@mosaic/ui/modals";
import { ArrowsClockwise, Bell, Trash } from "@phosphor-icons/react";
import { useState } from "react";
import { ReminderActions } from "./ReminderActions.tsx";
import {
  defaultWhen,
  type Reminder,
  type RepeatChoice,
  type ReminderPatch,
} from "./reminders-api.ts";
import type { Strings } from "./strings.ts";

const REPEATS = ["none", "day", "week", "month", "year"] as const satisfies readonly RepeatChoice[];
const REPEAT_LABEL = {
  none: "repeatNone",
  day: "repeatDay",
  week: "repeatWeek",
  month: "repeatMonth",
  year: "repeatYear",
} as const;
const KEEP = "keep";

export interface ReminderFields {
  text: string;
  at: string;
  /** undefined leaves the rule of an existing reminder as it is */
  repeat: RepeatChoice | undefined;
}

/** The window of one reminder, or of a new one; the fields are saved together, the quick actions act at once */
export function ReminderDialog({
  open,
  reminder,
  t,
  note,
  onClose,
  onSave,
  onChange,
  onDelete,
}: {
  open: boolean;
  /** undefined for a new one */
  reminder: Reminder | undefined;
  t: Strings;
  /** when it fires, as the list says it */
  note?: string | undefined;
  onClose: () => void;
  onSave: (fields: ReminderFields) => Promise<boolean>;
  onChange: (body: ReminderPatch) => void;
  onDelete: () => void;
}) {
  const [base] = useState(() => ({
    text: reminder?.text ?? "",
    at: reminder?.at.slice(0, 16) ?? defaultWhen(),
  }));
  const [text, setText] = useState(base.text);
  const [at, setAt] = useState(base.at);
  const [repeat, setRepeat] = useState<RepeatChoice | typeof KEEP>(reminder ? KEEP : "none");
  const [saving, setSaving] = useState(false);
  const dirty = text !== base.text || at !== base.at || (repeat !== KEEP && repeat !== "none");

  const save = async (): Promise<void> => {
    setSaving(true);
    const done = await onSave({
      text: text.trim(),
      at,
      repeat: repeat === KEEP ? undefined : repeat,
    });
    setSaving(false);
    if (done) onClose();
  };

  return (
    <EditorDialog
      open={open}
      name={base.text}
      onClose={onClose}
      mark={
        <EditorMark>
          <Bell weight="duotone" />
        </EditorMark>
      }
      label={reminder ? t.reminder : t.newReminder}
      dirty={dirty}
      saving={saving}
      canSave={text.trim() !== "" && at !== ""}
      onSave={() => void save()}
      actions={
        reminder && (
          <Tooltip content={t.delete}>
            <Button
              variant="ghost"
              size="icon"
              aria-label={t.delete}
              onClick={async () => {
                if (!(await confirmDialog({ title: t.confirmDelete, destructive: true }))) return;
                onDelete();
              }}
            >
              <Trash />
            </Button>
          </Tooltip>
        )
      }
    >
      <input
        value={text}
        onChange={(event) => setText(event.target.value)}
        placeholder={t.textLabel}
        aria-label={t.textLabel}
        autoFocus={!reminder}
        maxLength={500}
        className={editorTitle}
      />
      {note && <p className="text-muted-foreground text-sm">{note}</p>}
      <div className="flex flex-wrap gap-2">
        <Input
          type="datetime-local"
          aria-label={t.whenLabel}
          className="w-auto min-w-52"
          value={at}
          onChange={(event) => setAt(event.target.value)}
        />
        <SelectField
          aria-label={t.repeatLabel}
          icon={ArrowsClockwise}
          className="w-auto min-w-44"
          value={repeat}
          onValueChange={(next) =>
            setRepeat(REPEATS.find((value) => value === next) ?? (reminder ? KEEP : "none"))
          }
          options={[
            ...(reminder ? [{ value: KEEP, label: t.repeatKeep }] : []),
            ...REPEATS.map((value) => ({ value, label: t[REPEAT_LABEL[value]] })),
          ]}
        />
      </div>
      {reminder && <ReminderActions reminder={reminder} t={t} onChange={onChange} />}
      {reminder && <RelatedRecords entity="reminder" id={reminder.id} />}
    </EditorDialog>
  );
}
