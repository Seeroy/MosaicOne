"use client";

import type { Calendar, CalendarEvent } from "@mosaic/api-client";
import { RelatedBlock } from "@/features/links/RelatedBlock";
import { Segmented } from "@mosaic/ui/components/segmented";
import { SelectField } from "@mosaic/ui/components/select-field";
import { Button } from "@mosaic/ui/components/ui/button";
import { Input } from "@mosaic/ui/components/ui/input";
import { Textarea } from "@mosaic/ui/components/ui/textarea";
import { ToggleChip, ToggleGroup } from "@mosaic/ui/components/ui/toggle";
import {
  Bell,
  CalendarCheck,
  CheckCircle,
  Eye,
  MapPin,
  NotePencil,
  Palette,
  Prohibit,
  Trash,
} from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { useFieldErrors } from "@/shared/errors/useFieldErrors";
import { ModuleSlot } from "@/shared/modules/ModuleSlot";
import {
  endOf,
  type EventDialogTarget,
  type FormState,
  initialOf,
  MAX_REMINDERS,
  startOf,
} from "./event-form.ts";
import { EventDeleteConfirm } from "./EventDeleteConfirm";
import { EventRepeatField } from "./EventRepeatField";
import { EventWhenField } from "./EventWhenField";
import { Field } from "./Field";
import { useReminderLabel } from "./useReminderLabel.ts";
import { ALL_DAY_REMINDERS, buildRule, TIMED_REMINDERS } from "./repeat.ts";
import type { CalendarContext } from "./useCalendar.ts";
import { useEventMutations } from "./useEventMutations.ts";

export function EventForm({
  target,
  scope,
  event,
  calendars,
  context,
  onClose,
}: {
  target: EventDialogTarget;
  scope: "this" | "all";
  event: CalendarEvent | null;
  calendars: readonly Calendar[];
  context: CalendarContext;
  onClose: () => void;
}) {
  const t = useTranslations("calendar");
  const [form, setForm] = useState<FormState>(() =>
    initialOf(target, scope, event, calendars, context),
  );
  const [confirmDelete, setConfirmDelete] = useState(false);
  const occurrence = target.mode === "edit" ? target.occurrence : null;
  const single = scope === "this" && occurrence?.recurring === true;

  const { create, update, remove } = useEventMutations(onClose);
  const pending = create.isPending || update.isPending || remove.isPending;
  const refused = useFieldErrors(create.error ?? update.error, {
    title: {},
    location: {},
    notes: {},
  });
  const titleField = refused.field("title", "event-title");
  const placeField = refused.field("location", "event-location");
  const notesField = refused.field("notes", "event-notes");
  const error = refused.rest ? (create.error ?? update.error) : remove.error;

  const set = <Key extends keyof FormState>(key: Key, value: FormState[Key]): void =>
    setForm((previous) => ({ ...previous, [key]: value }));

  const valid =
    form.title.trim() !== "" &&
    startOf(form) !== "" &&
    (form.allDay ? form.endDate >= form.startDate : endOf(form) > startOf(form)) &&
    calendars.length > 0;

  const save = (): void => {
    const common = {
      title: form.title.trim(),
      notes: form.notes,
      location: form.location.trim(),
      start: startOf(form),
      end: endOf(form),
    };
    if (target.mode === "create") {
      create.mutate({
        body: {
          ...common,
          calendarId: form.calendarId,
          allDay: form.allDay,
          rrule: buildRule(form.repeat),
          busy: form.busy,
          reminders: form.reminders,
        },
      });
      return;
    }
    if (single && occurrence?.recurrenceId) {
      update.mutate({
        path: { id: target.occurrence.eventId },
        body: { ...common, scope: "this", occurrence: occurrence.recurrenceId },
      });
      return;
    }
    update.mutate({
      path: { id: target.occurrence.eventId },
      body: {
        ...common,
        scope: "all",
        calendarId: form.calendarId,
        allDay: form.allDay,
        rrule: buildRule(form.repeat),
        busy: form.busy,
        reminders: form.reminders,
      },
    });
  };

  const reminderOptions = form.allDay ? ALL_DAY_REMINDERS : TIMED_REMINDERS;
  const reminderLabel = useReminderLabel();

  const calendarColor = calendars.find((calendar) => calendar.id === form.calendarId)?.color;

  return (
    <form
      ref={refused.form}
      className="flex flex-col gap-4"
      onSubmit={(submit) => {
        submit.preventDefault();
        if (valid && !pending) save();
      }}
    >
      <Input
        id="event-title"
        {...titleField.control}
        autoFocus={target.mode === "create"}
        aria-label={t("event.title")}
        placeholder={t("event.titlePlaceholder")}
        value={form.title}
        maxLength={200}
        onChange={(change) => set("title", change.target.value)}
        className="h-11 text-lg font-medium md:text-lg"
      />
      {titleField.error}

      <EventWhenField form={form} single={single} context={context} onChange={setForm} />

      {!single && (
        <EventRepeatField
          repeat={form.repeat}
          startDate={form.startDate}
          onChange={(repeat) => set("repeat", repeat)}
        />
      )}

      {!single && (
        <Field icon={Bell} label={t("event.reminders")}>
          <ToggleGroup<string>
            multiple
            aria-label={t("event.reminders")}
            value={form.reminders.map(String)}
            onValueChange={(next) => set("reminders", next.map(Number).slice(0, MAX_REMINDERS))}
          >
            {reminderOptions.map((minutes) => (
              <ToggleChip<string> key={minutes} value={String(minutes)} className="h-8">
                {reminderLabel(minutes)}
              </ToggleChip>
            ))}
          </ToggleGroup>
        </Field>
      )}

      {!single && (
        <Field icon={Palette} label={t("event.calendar")} htmlFor="event-calendar">
          <div className="flex items-center gap-2">
            <span
              data-cal={calendarColor}
              className="size-3 shrink-0 rounded-full bg-(--c)"
              aria-hidden="true"
            />
            <SelectField
              id="event-calendar"
              value={form.calendarId}
              onValueChange={(value) => set("calendarId", value)}
              options={calendars.map((calendar) => ({ value: calendar.id, label: calendar.name }))}
            />
          </div>
        </Field>
      )}

      <Field icon={MapPin} label={t("event.location")} htmlFor="event-location">
        <Input
          id="event-location"
          {...placeField.control}
          value={form.location}
          maxLength={300}
          placeholder={t("event.locationPlaceholder")}
          onChange={(change) => set("location", change.target.value)}
          className="rounded-control px-3"
        />
        {placeField.error}
      </Field>

      <Field icon={NotePencil} label={t("event.notes")} htmlFor="event-notes">
        <Textarea
          id="event-notes"
          {...notesField.control}
          value={form.notes}
          maxLength={4000}
          rows={3}
          onChange={(change) => set("notes", change.target.value)}
        />
        {notesField.error}
      </Field>

      {!single && (
        <Field icon={Eye} label={t("event.availability")}>
          <Segmented
            label={t("event.availability")}
            value={form.busy ? "busy" : "free"}
            onChange={(value) => set("busy", value === "busy")}
            options={[
              { value: "busy", icon: Prohibit, label: t("event.busy") },
              { value: "free", icon: CheckCircle, label: t("event.free") },
            ]}
            className="self-start"
          />
        </Field>
      )}

      {occurrence && (
        <ModuleSlot
          slot="calendar.event.panel"
          props={{ eventId: occurrence.eventId }}
          className="flex flex-col gap-2"
        />
      )}

      {occurrence && <RelatedBlock record={{ type: "core/event", id: occurrence.eventId }} />}

      <FailureNotice error={error} />

      {confirmDelete && occurrence && (
        <EventDeleteConfirm
          recurrenceId={(occurrence.recurring && occurrence.recurrenceId) || null}
          pending={remove.isPending}
          onDelete={(query) => remove.mutate({ path: { id: occurrence.eventId }, query })}
          onCancel={() => setConfirmDelete(false)}
        />
      )}

      <div className="flex items-center gap-2">
        {target.mode === "edit" && (
          <Button type="button" variant="ghost" onClick={() => setConfirmDelete(true)}>
            <Trash weight="duotone" />
            {t("event.delete")}
          </Button>
        )}
        <span className="flex-1" />
        <Button type="button" variant="ghost" onClick={onClose}>
          {t("event.cancel")}
        </Button>
        <Button
          type="submit"
          variant="primary"
          disabled={!valid}
          loading={create.isPending || update.isPending}
        >
          <CalendarCheck weight="bold" />
          {t("event.save")}
        </Button>
      </div>
    </form>
  );
}
