import { useModuleApi, useToast } from "@mosaic/sdk/frontend";
import { useCallback, useEffect, useState } from "react";
import type { ReminderFields } from "./ReminderDialog.tsx";
import { strings } from "./strings.ts";
import {
  browserTimeZone,
  CreatedSchema,
  OkSchema,
  type Reminder,
  ReminderListSchema,
  type ReminderPatch,
} from "./reminders-api.ts";

/** The list of reminders and the writes of the screen; every write reads the list again */
export function useReminders() {
  const api = useModuleApi();
  const toast = useToast();
  const [reminders, setReminders] = useState<Reminder[] | null>(null);
  const [failed, setFailed] = useState(false);

  const load = useCallback(async (): Promise<void> => {
    try {
      setReminders((await api.get("/reminders", ReminderListSchema)).reminders);
      setFailed(false);
    } catch {
      setFailed(true);
    }
  }, [api]);

  useEffect(() => {
    void load();
  }, [load]);

  const run = async (action: () => Promise<unknown>, done?: string): Promise<void> => {
    try {
      await action();
      if (done !== undefined) toast.show(done);
    } catch (error: unknown) {
      toast.fail(error);
    }
    await load();
  };

  const store = async (fields: ReminderFields, id?: string): Promise<boolean> => {
    const repeat =
      fields.repeat === undefined
        ? {}
        : fields.repeat === "none"
          ? id && { repeat: null }
          : { repeat: { every: fields.repeat } };
    try {
      if (id === undefined)
        await api.send("POST", "/reminders", CreatedSchema, {
          body: { text: fields.text, at: fields.at, timeZone: browserTimeZone(), ...repeat },
        });
      else
        await api.send("PATCH", "/reminder", OkSchema, {
          query: { id },
          body: { text: fields.text, at: fields.at, ...repeat },
        });
    } catch (error: unknown) {
      toast.fail(error);
      return false;
    }
    toast.show(strings().saved);
    await load();
    return true;
  };

  const patch = (reminder: Reminder, body: ReminderPatch): void => {
    void run(() => api.send("PATCH", "/reminder", OkSchema, { query: { id: reminder.id }, body }));
  };

  const remove = (reminder: Reminder): void => {
    void run(
      () => api.send("DELETE", "/reminder", OkSchema, { query: { id: reminder.id } }),
      strings().deleted,
    );
  };

  return { reminders, failed, load, store, patch, remove };
}
