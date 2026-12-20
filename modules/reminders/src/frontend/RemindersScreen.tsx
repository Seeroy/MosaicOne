import { type ScreenProps, useLinkedItem } from "@mosaic/sdk/frontend";
import { ErrorNotice } from "@mosaic/ui/components/error-notice";
import { Page, PageHeader } from "@mosaic/ui/components/page";
import { Segmented } from "@mosaic/ui/components/segmented";
import { Button } from "@mosaic/ui/components/ui/button";
import { confirmDialog } from "@mosaic/ui/modals";
import { Bell, Clock, ClockCounterClockwise, Plus, PuzzlePiece } from "@phosphor-icons/react";
import { useMemo, useState } from "react";
import { ReminderCard } from "./ReminderCard.tsx";
import { ReminderDialog } from "./ReminderDialog.tsx";
import { shownIn, type Tab } from "./reminder-tabs.ts";
import { whenOf } from "./reminder-when.ts";
import type { Reminder } from "./reminders-api.ts";
import { strings } from "./strings.ts";
import { useReminders } from "./useReminders.ts";

/** The reminders of the owner: what comes next and what has fired; a new one and an edit open in a window */
export function RemindersScreen({ params }: Partial<ScreenProps>) {
  const t = useMemo(() => strings(), []);
  const { reminders, failed, load, store, patch, remove } = useReminders();
  const [tab, setTab] = useState<Tab>("upcoming");
  // every opening of the window of a new reminder starts with an empty form
  const [composing, setComposing] = useState<{ open: boolean; turn: number }>({
    open: false,
    turn: 0,
  });

  const askRemove = async (reminder: Reminder): Promise<void> => {
    if (await confirmDialog({ title: t.confirmDelete, destructive: true })) remove(reminder);
  };

  const shown = shownIn(tab, reminders ?? []);
  const fromModules = (reminders ?? []).filter((reminder) => reminder.automatic && !reminder.done);

  // `/m/reminders/<id>` is where a notification, the calendar or the chat lead
  const item = useLinkedItem("/m/reminders", params?.["id"]);
  const linked = item.id;
  const opened = reminders?.find((reminder) => reminder.id === linked);
  const close = (): void => item.close();

  return (
    <Page>
      <PageHeader
        title={t.title}
        subtitle={t.subtitle}
        actions={
          <Button
            variant="primary"
            onClick={() => setComposing((now) => ({ open: true, turn: now.turn + 1 }))}
          >
            <Plus weight="bold" aria-hidden="true" />
            {t.newReminder}
          </Button>
        }
      />

      <Segmented
        label={t.title}
        value={tab}
        onChange={setTab}
        options={[
          { value: "upcoming", icon: Clock, label: t.upcoming },
          { value: "past", icon: ClockCounterClockwise, label: t.past },
          {
            value: "modules",
            icon: PuzzlePiece,
            label:
              fromModules.length > 0 ? `${t.fromModules} · ${fromModules.length}` : t.fromModules,
          },
        ]}
      />

      {failed && (
        <ErrorNotice
          title={t.loadFailed}
          explanation={t.loadFailedWhy}
          action={t.retry}
          onAction={() => void load()}
        />
      )}

      <ul className="flex flex-col gap-2" aria-label={tab === "modules" ? t.fromModules : t[tab]}>
        {shown.map((reminder) => (
          <ReminderCard
            key={reminder.id}
            reminder={reminder}
            t={t}
            onOpen={() => item.open(reminder.id)}
            onDelete={() => void askRemove(reminder)}
            onChange={(body) => patch(reminder, body)}
          />
        ))}
      </ul>
      {tab === "modules" && shown.length > 0 && (
        <p className="text-muted-foreground text-sm">{t.fromModulesHint}</p>
      )}
      {reminders && shown.length === 0 && !failed && (
        <div className="text-muted-foreground flex flex-col items-center gap-2 py-12 text-center text-sm">
          <Bell weight="duotone" className="size-10" aria-hidden="true" />
          <p className="text-foreground font-medium">
            {tab === "upcoming" ? t.emptyUpcoming : tab === "past" ? t.emptyPast : t.emptyModules}
          </p>
          {tab === "upcoming" && <p>{t.emptyUpcomingHint}</p>}
        </div>
      )}

      <ReminderDialog
        key={`new-${composing.turn}`}
        open={composing.open}
        reminder={undefined}
        t={t}
        onClose={() => setComposing((now) => ({ ...now, open: false }))}
        onSave={(fields) => store(fields)}
        onChange={() => undefined}
        onDelete={() => undefined}
      />
      {opened && (
        <ReminderDialog
          key={opened.id}
          open
          reminder={opened}
          note={whenOf(opened, t)}
          t={t}
          onClose={close}
          onSave={(fields) => store(fields, opened.id)}
          onChange={(body) => patch(opened, body)}
          onDelete={() => {
            remove(opened);
            close();
          }}
        />
      )}
      {linked !== undefined && reminders !== null && !opened && (
        <p role="alert" className="text-muted-foreground text-sm">
          {t.notFound}
        </p>
      )}
    </Page>
  );
}
