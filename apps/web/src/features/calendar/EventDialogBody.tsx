"use client";

import { type Calendar, getCalendarEventOptions } from "@mosaic/api-client";
import { DialogHeader, DialogTitle } from "@mosaic/ui/components/ui/dialog";
import { Segmented } from "@mosaic/ui/components/segmented";
import { ArrowsClockwise, CalendarBlank, CalendarDot } from "@phosphor-icons/react";
import { useQuery } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toProblem } from "@/shared/api/problem";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import type { CalendarContext } from "./useCalendar.ts";
import { EventForm } from "./EventForm";
import type { EventDialogTarget } from "./event-form.ts";

export function EventDialogBody({
  target,
  calendars,
  context,
  onClose,
}: {
  target: EventDialogTarget;
  calendars: readonly Calendar[];
  context: CalendarContext;
  onClose: () => void;
}) {
  const t = useTranslations("calendar");
  const eventId = target.mode === "edit" ? target.occurrence.eventId : null;
  const query = useQuery({
    ...getCalendarEventOptions({ path: { id: eventId ?? "" } }),
    enabled: eventId !== null,
  });
  // chosen above the form, so the form starts from the matching values
  const [scope, setScope] = useState<"this" | "all">("this");
  const recurring = target.mode === "edit" && target.occurrence.recurring;
  const ready = target.mode === "create" || query.data !== undefined;

  return (
    <>
      <DialogHeader>
        <DialogTitle className="flex items-center gap-2 text-base">
          <CalendarBlank weight="duotone" className="text-accent-text size-5" aria-hidden="true" />
          {target.mode === "edit" ? t("event.editTitle") : t("event.createTitle")}
        </DialogTitle>
      </DialogHeader>
      {recurring && (
        <Segmented
          label={t("event.applyTo")}
          value={scope}
          onChange={setScope}
          options={[
            { value: "this", icon: CalendarDot, label: t("event.thisOne") },
            { value: "all", icon: ArrowsClockwise, label: t("event.allOfSeries") },
          ]}
          className="self-start"
        />
      )}
      {ready && (
        <EventForm
          key={`${target.mode === "edit" ? target.occurrence.key : "new"}:${scope}`}
          target={target}
          scope={recurring ? scope : "all"}
          event={query.data ?? null}
          calendars={calendars}
          context={context}
          onClose={onClose}
        />
      )}
      {!ready && query.isError && <ProblemNotice problem={toProblem(query.error)} />}
    </>
  );
}
