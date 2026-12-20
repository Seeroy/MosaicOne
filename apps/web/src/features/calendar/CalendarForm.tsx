"use client";

import {
  type Calendar,
  createCalendarMutation,
  deleteCalendarMutation,
  listCalendarsQueryKey,
  listSharesGivenOptions,
  updateCalendarMutation,
} from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import { Input } from "@mosaic/ui/components/ui/input";
import { Check, Trash } from "@phosphor-icons/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { INLINE_ERROR } from "@/shared/api/mutation-feedback";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { useFieldErrors } from "@/shared/errors/useFieldErrors";
import { refreshCalendar } from "./useCalendar.ts";
import { RadioGroup, RadioSwatch } from "@mosaic/ui/components/ui/radio-group";

// color names the api accepts, in picker order
export const COLORS = [
  "amber",
  "rose",
  "orange",
  "lime",
  "emerald",
  "teal",
  "sky",
  "indigo",
  "violet",
  "slate",
] as const;

export function CalendarForm({
  calendar,
  count,
  onClose,
}: {
  calendar: Calendar | null;
  count: number;
  onClose: () => void;
}) {
  const t = useTranslations("calendar");
  const common = useTranslations("common");
  const queryClient = useQueryClient();
  const [name, setName] = useState(calendar?.name ?? "");
  const [color, setColor] = useState<string>(calendar?.color ?? "sky");
  const [isDefault, setIsDefault] = useState(calendar?.isDefault ?? false);
  const [confirm, setConfirm] = useState(false);

  // those who read the calendar lose it with the calendar
  const given = useQuery({
    ...listSharesGivenOptions({
      query: { space: "core", kind: "calendar", resourceId: calendar?.id ?? "" },
    }),
    enabled: confirm && calendar !== null,
  });
  const losing = (given.data?.items ?? []).map((share) => share.recipient.name);

  const done = (): void => {
    void queryClient.invalidateQueries({ queryKey: listCalendarsQueryKey() });
    void refreshCalendar(queryClient);
    onClose();
  };
  const create = useMutation({ ...createCalendarMutation(), onSuccess: done, meta: INLINE_ERROR });
  const update = useMutation({ ...updateCalendarMutation(), onSuccess: done, meta: INLINE_ERROR });
  const remove = useMutation({
    ...deleteCalendarMutation(),
    onSuccess: done,
    meta: { success: common("deleted"), error: false },
  });
  const refused = useFieldErrors(create.error ?? update.error, { name: {} });
  const nameField = refused.field("name", "calendar-name");
  const error = refused.rest ? (create.error ?? update.error) : remove.error;
  const color10 = COLORS.find((item) => item === color) ?? "amber";

  return (
    <form
      ref={refused.form}
      className="flex flex-col gap-4"
      onSubmit={(submit) => {
        submit.preventDefault();
        if (name.trim() === "") return;
        const body = { name: name.trim(), color: color10, isDefault };
        if (calendar) update.mutate({ path: { id: calendar.id }, body });
        else create.mutate({ body });
      }}
    >
      <Input
        id="calendar-name"
        {...nameField.control}
        autoFocus
        aria-label={t("calendars.name")}
        placeholder={t("calendars.namePlaceholder")}
        value={name}
        maxLength={60}
        onChange={(change) => setName(change.target.value)}
        className="rounded-control px-3 text-base"
      />
      {nameField.error}
      <RadioGroup<(typeof COLORS)[number]>
        aria-label={t("calendars.color")}
        value={color10}
        onValueChange={setColor}
        className="flex-row flex-wrap"
      >
        {COLORS.map((item) => (
          <RadioSwatch<(typeof COLORS)[number]>
            key={item}
            value={item}
            aria-label={t(`colors.${item}`)}
            data-cal={item}
            className="bg-(--c)"
          />
        ))}
      </RadioGroup>
      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          checked={isDefault}
          disabled={calendar?.isDefault === true}
          onChange={(change) => setIsDefault(change.target.checked)}
          className="accent-primary size-4"
        />
        {t("calendars.makeDefault")}
      </label>
      <FailureNotice error={error} />
      {confirm && calendar && (
        <div className="border-border bg-surface-warm flex flex-col gap-2 rounded-control border p-3">
          <p className="text-sm">{t("calendars.deleteText")}</p>
          {losing.length > 0 && (
            <p className="text-sm">{t("shared.losing", { names: losing.join(", ") })}</p>
          )}
          <div className="flex gap-2">
            <Button
              type="button"
              variant="destructive"
              loading={remove.isPending}
              onClick={() => remove.mutate({ path: { id: calendar.id } })}
            >
              <Trash weight="bold" aria-hidden="true" />
              {t("calendars.deleteConfirm")}
            </Button>
            <Button type="button" variant="ghost" onClick={() => setConfirm(false)}>
              {t("event.cancel")}
            </Button>
          </div>
        </div>
      )}
      <div className="flex items-center gap-2">
        {calendar && count > 1 && (
          <Button type="button" variant="ghost" onClick={() => setConfirm(true)}>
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
          disabled={name.trim() === ""}
          loading={create.isPending || update.isPending}
        >
          <Check weight="bold" aria-hidden="true" />
          {t("event.save")}
        </Button>
      </div>
    </form>
  );
}
