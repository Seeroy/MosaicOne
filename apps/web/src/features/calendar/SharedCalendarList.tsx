"use client";

import {
  listSharedCalendarsQueryKey,
  type SharedCalendar,
  setShareInBriefMutation,
} from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import { Switch } from "@mosaic/ui/components/ui/switch";
import { cn } from "@mosaic/ui/lib/utils";
import { Check, Lock, PencilSimple, Plus, UsersThree } from "@phosphor-icons/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { useId } from "react";
import { QUIET_SUCCESS } from "@/shared/api/mutation-feedback";
import { type CalendarContext, useSaveSettings } from "./useCalendar";

/** The calendars other people opened to this account: shown on the grid by a switch, counted in free time by another */
export function SharedCalendarList({
  calendars,
  context,
  onCreate,
}: {
  calendars: readonly SharedCalendar[];
  context: CalendarContext;
  /** a calendar opened for editing takes a new event */
  onCreate: (calendar: SharedCalendar) => void;
}) {
  const t = useTranslations("calendar");
  const queryClient = useQueryClient();
  const save = useSaveSettings(QUIET_SUCCESS);
  const briefId = useId();
  const inBrief = useMutation({
    ...setShareInBriefMutation(),
    meta: QUIET_SUCCESS,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: listSharedCalendarsQueryKey() }),
  });
  const hidden = context.settings.hiddenCalendars;
  if (calendars.length === 0) return null;

  const toggle = (id: string): void => {
    const next = hidden.includes(id) ? hidden.filter((item) => item !== id) : [...hidden, id];
    save.mutate({ body: { ...context.settings, hiddenCalendars: next } });
  };

  return (
    <section aria-label={t("shared.title")} className="flex flex-col gap-1">
      <h2 className="text-meta flex items-center gap-1.5 px-1 text-xs font-medium tracking-wide uppercase">
        <UsersThree weight="duotone" className="size-4" aria-hidden="true" />
        {t("shared.title")}
      </h2>
      <ul className="flex flex-col gap-1">
        {calendars.map((calendar) => {
          const on = !hidden.includes(calendar.id);
          const editable = calendar.level === "write";
          return (
            <li key={calendar.id} data-cal={calendar.color} className="flex flex-col">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  role="switch"
                  aria-checked={on}
                  aria-label={`${t("shared.show")}: ${calendar.name}`}
                  onClick={() => toggle(calendar.id)}
                  className="hover:bg-surface-warm focus-visible:ring-ring flex min-w-0 flex-1 items-center gap-2.5 rounded-control px-2 py-1.5 text-left text-sm outline-none focus-visible:ring-2"
                >
                  <span
                    className={cn(
                      "grid size-4 shrink-0 place-items-center rounded-[5px] border-2 border-(--c)",
                      on && "bg-(--c)",
                    )}
                  >
                    {on && <Check weight="bold" className="text-primary-foreground size-3" />}
                  </span>
                  <span className="min-w-0">
                    <span className={cn("block truncate", !on && "text-muted-foreground")}>
                      {calendar.name}
                    </span>
                    <span className="text-muted-foreground block truncate text-xs">
                      {t("shared.ownerMark", { owner: calendar.owner.name })}
                    </span>
                  </span>
                </button>
                {editable ? (
                  <>
                    <PencilSimple
                      weight="duotone"
                      className="text-muted-foreground size-4 shrink-0"
                      aria-label={t("shared.canEdit")}
                    />
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={t("create")}
                      onClick={() => onCreate(calendar)}
                    >
                      <Plus weight="bold" />
                    </Button>
                  </>
                ) : (
                  <Lock
                    weight="duotone"
                    className="text-muted-foreground mr-2 size-4 shrink-0"
                    aria-label={t("shared.lock")}
                  />
                )}
              </div>
              <div className="flex items-center gap-2 px-2 pb-1">
                <Switch
                  id={`${briefId}-${calendar.id}`}
                  checked={calendar.inBrief}
                  onCheckedChange={(next) =>
                    inBrief.mutate({ path: { id: calendar.grantId }, body: { inBrief: next } })
                  }
                />
                <label
                  htmlFor={`${briefId}-${calendar.id}`}
                  title={t("shared.inBriefHint")}
                  className="text-muted-foreground text-xs"
                >
                  {t("shared.inBrief")}
                </label>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
