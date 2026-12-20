import { Bell, Check, Plus, X } from "@phosphor-icons/react";
import { useModuleApi, useToast } from "@mosaic/sdk/frontend";
import { Button } from "@mosaic/ui/components/ui/button";
import { Input } from "@mosaic/ui/components/ui/input";
import { useState } from "react";
import type { Strings } from "./strings.ts";
import { DeletedSchema, MadeSchema, type TaskCard, type TaskReminder } from "./tasks-api.ts";
import { useRefresh } from "./useTasks.ts";

const NINE = "T09:00";

/** `YYYY-MM-DDTHH:mm` of now on the browser's wall clock */
const localNow = (): string => new Date().toLocaleString("sv-SE").slice(0, 16).replace(" ", "T");

/** The morning of the due day when it is ahead, otherwise tomorrow morning */
function suggested(dueOn: string | null): string {
  if (dueOn !== null && `${dueOn}${NINE}` > localNow()) return `${dueOn}${NINE}`;
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  return `${tomorrow.toLocaleDateString("en-CA")}${NINE}`;
}

const when = (at: string): string =>
  new Date(at).toLocaleString(document.documentElement.lang || "ru", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });

/** Reminders about one task; the block is absent while the module `reminders` is not there to keep them */
export function TaskReminders({ task, t }: { task: TaskCard; t: Strings }) {
  const api = useModuleApi();
  const toast = useToast();
  const refresh = useRefresh();
  const [at, setAt] = useState(() => suggested(task.dueOn));
  const [busy, setBusy] = useState(false);
  if (!task.reminders) return null;

  const run = async (work: () => Promise<unknown>): Promise<void> => {
    setBusy(true);
    try {
      await work();
    } catch (error: unknown) {
      toast.fail(error);
    } finally {
      setBusy(false);
      await refresh();
    }
  };

  const add = (): Promise<void> =>
    run(() =>
      api.send("POST", "/task/reminders", MadeSchema, { query: { id: task.id }, body: { at } }),
    );

  const remove = (reminder: TaskReminder): Promise<void> =>
    run(() =>
      api.send("DELETE", "/task/reminders", DeletedSchema, {
        query: { id: task.id, reminder: reminder.id },
      }),
    );

  return (
    <section className="flex flex-col gap-1.5" aria-label={t.reminders}>
      <h3 className="text-muted-foreground text-xs font-medium">{t.reminders}</h3>
      {task.reminders.length > 0 && (
        <ul className="flex flex-col gap-1">
          {task.reminders.map((reminder) => {
            const over = reminder.done || reminder.past;
            return (
              <li key={reminder.id} className="flex items-center gap-2 text-sm">
                {reminder.done ? (
                  <Check
                    weight="bold"
                    className="text-muted-foreground size-4"
                    aria-hidden="true"
                  />
                ) : (
                  <Bell weight="duotone" className="text-accent-text size-4" aria-hidden="true" />
                )}
                <span className={`font-mono text-xs ${over ? "text-muted-foreground" : ""}`}>
                  {when(reminder.at)}
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  className="ml-auto"
                  disabled={busy}
                  aria-label={`${t.removeReminder} ${when(reminder.at)}`}
                  onClick={() => void remove(reminder)}
                >
                  <X />
                </Button>
              </li>
            );
          })}
        </ul>
      )}
      {!task.done && (
        <form
          className="flex flex-wrap gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            void add();
          }}
        >
          <Input
            type="datetime-local"
            value={at}
            min={localNow()}
            required
            onChange={(event) => setAt(event.target.value)}
            aria-label={t.remindAt}
            className="w-auto min-w-56 flex-1 font-mono"
          />
          <Button type="submit" variant="secondary" disabled={busy || at === ""}>
            <Plus weight="bold" />
            {t.remind}
          </Button>
        </form>
      )}
    </section>
  );
}
