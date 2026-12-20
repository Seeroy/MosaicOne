"use client";

import type { Calendar } from "@mosaic/api-client";
import { Button } from "@mosaic/ui/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@mosaic/ui/components/ui/dialog";
import { cn } from "@mosaic/ui/lib/utils";
import { CalendarDots, Check, PencilSimple, Plus, ShareNetwork } from "@phosphor-icons/react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { QUIET_SUCCESS } from "@/shared/api/mutation-feedback";
import { useSaveSettings, type CalendarContext } from "./useCalendar";
import { CalendarForm } from "./CalendarForm";
import { ShareDialog } from "../sharing/ShareDialog";

export function CalendarList({
  calendars,
  context,
}: {
  calendars: readonly Calendar[];
  context: CalendarContext;
}) {
  const t = useTranslations("calendar");
  const save = useSaveSettings(QUIET_SUCCESS);
  const [editing, setEditing] = useState<Calendar | "new" | null>(null);
  const [sharing, setSharing] = useState<Calendar | null>(null);
  const hidden = context.settings.hiddenCalendars;

  const toggle = (id: string): void => {
    const next = hidden.includes(id) ? hidden.filter((item) => item !== id) : [...hidden, id];
    save.mutate({ body: { ...context.settings, hiddenCalendars: next } });
  };

  return (
    <section aria-label={t("calendars.title")} className="flex flex-col gap-1">
      <div className="flex items-center justify-between px-1">
        <h2 className="text-meta flex items-center gap-1.5 text-xs font-medium tracking-wide uppercase">
          <CalendarDots weight="duotone" className="size-4" aria-hidden="true" />
          {t("calendars.title")}
        </h2>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={t("calendars.add")}
          onClick={() => setEditing("new")}
        >
          <Plus weight="bold" />
        </Button>
      </div>
      <ul className="flex flex-col">
        {calendars.map((calendar) => {
          const on = !hidden.includes(calendar.id);
          return (
            <li
              key={calendar.id}
              data-cal={calendar.color}
              className="group flex items-center gap-1"
            >
              <button
                type="button"
                role="switch"
                aria-checked={on}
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
                <span className={cn("truncate", !on && "text-muted-foreground")}>
                  {calendar.name}
                </span>
              </button>
              {!calendar.isDefault && (
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t("shared.share", { name: calendar.name })}
                  onClick={() => setSharing(calendar)}
                  className="opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100"
                >
                  <ShareNetwork weight="duotone" />
                </Button>
              )}
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={t("calendars.edit", { name: calendar.name })}
                onClick={() => setEditing(calendar)}
                className="opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 pointer-coarse:opacity-100"
              >
                <PencilSimple weight="duotone" />
              </Button>
            </li>
          );
        })}
      </ul>
      <Dialog open={editing !== null} onOpenChange={(open) => !open && setEditing(null)}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-base">
              <CalendarDots
                weight="duotone"
                className="text-accent-text size-5"
                aria-hidden="true"
              />
              {editing === "new" ? t("calendars.createTitle") : t("calendars.editTitle")}
            </DialogTitle>
          </DialogHeader>
          {editing !== null && (
            <CalendarForm
              key={editing === "new" ? "new" : editing.id}
              calendar={editing === "new" ? null : editing}
              count={calendars.length}
              onClose={() => setEditing(null)}
            />
          )}
        </DialogContent>
      </Dialog>
      {sharing && (
        <ShareDialog
          open
          target={{
            space: "core",
            kind: "calendar",
            id: sharing.id,
            title: sharing.name,
            writable: true,
          }}
          onClose={() => setSharing(null)}
        />
      )}
    </section>
  );
}
