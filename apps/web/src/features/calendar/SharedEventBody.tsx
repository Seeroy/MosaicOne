"use client";

import {
  createSharedCalendarEventMutation,
  deleteSharedCalendarEventMutation,
  getSharedCalendarEventOptions,
  updateSharedCalendarEventMutation,
} from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import { DialogHeader, DialogTitle } from "@mosaic/ui/components/ui/dialog";
import { Input } from "@mosaic/ui/components/ui/input";
import { NoteBox } from "@mosaic/ui/components/note-box";
import { Textarea } from "@mosaic/ui/components/ui/textarea";
import {
  CalendarBlank,
  CalendarDots,
  Check,
  Clock,
  Lock,
  MapPin,
  NotePencil,
  Trash,
} from "@phosphor-icons/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { OWN_FEEDBACK } from "@/shared/api/mutation-feedback";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { EventDeleteConfirm } from "./EventDeleteConfirm";
import { Field } from "./Field";
import { NativeInput } from "./NativeInput";
import { refreshCalendar } from "./useCalendar";
import type { SharedEventTarget } from "./shared-event-target.ts";

interface Draft {
  title: string;
  location: string;
  notes: string;
  start: string;
  end: string;
}

export function SharedEventBody({
  target,
  onClose,
}: {
  target: SharedEventTarget;
  onClose: () => void;
}) {
  const t = useTranslations("calendar");
  const queryClient = useQueryClient();
  const calendarId = target.mode === "open" ? target.calendarId : target.calendar.id;
  const eventId = target.mode === "open" ? target.eventId : "";
  const query = useQuery({
    ...getSharedCalendarEventOptions({
      path: { calendarId, id: eventId },
    }),
    enabled: target.mode === "open",
  });
  const event = query.data;
  const [draft, setDraft] = useState<Draft | null>(null);
  const [confirm, setConfirm] = useState(false);

  const done = (): void => {
    void refreshCalendar(queryClient);
    onClose();
  };
  const create = useMutation({
    ...createSharedCalendarEventMutation(),
    onSuccess: done,
    meta: OWN_FEEDBACK,
  });
  const update = useMutation({
    ...updateSharedCalendarEventMutation(),
    onSuccess: done,
    meta: OWN_FEEDBACK,
  });
  const remove = useMutation({
    ...deleteSharedCalendarEventMutation(),
    onSuccess: done,
    meta: OWN_FEEDBACK,
  });
  const error = create.error ?? update.error ?? remove.error ?? query.error;

  const creating = target.mode === "create";
  const editable = creating || (event !== undefined && !event.readOnly);
  const shown: Draft | null =
    draft ??
    (creating
      ? {
          title: "",
          location: "",
          notes: "",
          start: `${target.date}T09:00`,
          end: `${target.date}T10:00`,
        }
      : event
        ? {
            title: event.title,
            location: event.location,
            notes: event.notes,
            start: event.start,
            end: event.end,
          }
        : null);
  const owner = creating ? target.calendar.owner.name : (event?.ownerName ?? "");
  const set = (patch: Partial<Draft>): void => {
    if (shown) setDraft({ ...shown, ...patch });
  };
  // an all-day or repeating event keeps its time, only the words change
  const wordsOnly = event !== undefined && (event.allDay || event.rrule !== null);

  const save = (): void => {
    if (!shown || shown.title.trim() === "") return;
    const words = {
      title: shown.title.trim(),
      location: shown.location.trim(),
      notes: shown.notes,
    };
    if (creating) {
      create.mutate({
        path: { calendarId },
        body: { ...words, start: shown.start, end: shown.end, calendarId },
      });
      return;
    }
    update.mutate({
      path: { calendarId, id: eventId },
      body: wordsOnly
        ? { ...words, scope: "all" }
        : { ...words, start: shown.start, end: shown.end, scope: "all" },
    });
  };

  return (
    <>
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2 text-base">
          <CalendarBlank weight="duotone" className="text-accent-text size-5" aria-hidden="true" />
          {creating ? t("event.createTitle") : t("shared.viewTitle", { owner })}
        </DialogTitle>
      </DialogHeader>
      <FailureNotice error={error} />
      {shown && (
        <form
          className="flex flex-col gap-4"
          onSubmit={(submit) => {
            submit.preventDefault();
            if (editable) save();
          }}
        >
          <Field icon={CalendarDots} label={t("event.title")} htmlFor="shared-title">
            <Input
              id="shared-title"
              value={shown.title}
              readOnly={!editable}
              maxLength={200}
              onChange={(change) => set({ title: change.target.value })}
            />
          </Field>
          <Field icon={Clock} label={t("event.when")}>
            <div className="flex flex-wrap items-center gap-2">
              <NativeInput
                type={event?.allDay ? "date" : "datetime-local"}
                aria-label={t("event.startDate")}
                value={event?.allDay ? shown.start.slice(0, 10) : shown.start}
                readOnly={!editable || wordsOnly}
                onChange={(change) => set({ start: change.target.value })}
                className="w-auto"
              />
              <NativeInput
                type={event?.allDay ? "date" : "datetime-local"}
                aria-label={t("event.endDate")}
                value={event?.allDay ? shown.end.slice(0, 10) : shown.end}
                readOnly={!editable || wordsOnly}
                onChange={(change) => set({ end: change.target.value })}
                className="w-auto"
              />
            </div>
          </Field>
          <Field icon={MapPin} label={t("event.location")} htmlFor="shared-location">
            <Input
              id="shared-location"
              value={shown.location}
              readOnly={!editable}
              maxLength={300}
              onChange={(change) => set({ location: change.target.value })}
            />
          </Field>
          <Field icon={NotePencil} label={t("event.notes")} htmlFor="shared-notes">
            <Textarea
              id="shared-notes"
              value={shown.notes}
              readOnly={!editable}
              maxLength={4000}
              rows={3}
              onChange={(change) => set({ notes: change.target.value })}
            />
          </Field>
          <NoteBox>
            {creating || editable
              ? t("shared.editNote", { owner })
              : event?.level === "write"
                ? t("shared.moduleNote")
                : t("shared.readOnlyNote")}
          </NoteBox>
          {confirm && (
            <EventDeleteConfirm
              recurrenceId={null}
              pending={remove.isPending}
              onDelete={(scope) =>
                remove.mutate({ path: { calendarId, id: eventId }, query: scope })
              }
              onCancel={() => setConfirm(false)}
            />
          )}
          <div className="flex items-center gap-2">
            {editable && !creating && (
              <Button type="button" variant="ghost" onClick={() => setConfirm(true)}>
                <Trash weight="duotone" aria-hidden="true" />
                {t("event.delete")}
              </Button>
            )}
            {!editable && (
              <span className="text-muted-foreground flex items-center gap-1.5 text-xs">
                <Lock weight="duotone" className="size-4" aria-hidden="true" />
                {t("shared.lock")}
              </span>
            )}
            <span className="flex-1" />
            <Button type="button" variant="ghost" onClick={onClose}>
              {t("event.cancel")}
            </Button>
            {editable && (
              <Button
                type="submit"
                variant="primary"
                disabled={shown.title.trim() === ""}
                loading={create.isPending || update.isPending}
              >
                <Check weight="bold" aria-hidden="true" />
                {t("event.save")}
              </Button>
            )}
          </div>
        </form>
      )}
    </>
  );
}
