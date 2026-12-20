"use client";

import {
  changeCalendarLayerItemMutation,
  deleteCalendarEventMutation,
  updateCalendarEventMutation,
} from "@mosaic/api-client";
import { ArrowUUpLeft } from "@phosphor-icons/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { OWN_FEEDBACK } from "@/shared/api/mutation-feedback";
import { type Problem, toProblem } from "@/shared/api/problem";
import { useHaptic } from "@/shared/telegram/useMiniApp";
import { useToast } from "@/shared/toast/useToast";
import { formatClock, formatDay, minutesOf } from "./calendar-dates";
import { eventOf, type GridItem } from "./calendar-items";
import type { DragKind, Span } from "./gestures";
import { type Change, changeOf } from "./reschedule";
import { type CalendarContext, refreshCalendar } from "./useCalendar";

/** Longer than the undo toast of `toast-store` */
const UNDO_MS = 9_500;

/** A delete is sent only after the toast is gone, so nothing needs restoring */
export function useReschedule(items: readonly GridItem[], context: CalendarContext) {
  const t = useTranslations("calendar.drag");
  const locale = useLocale();
  const toast = useToast();
  const haptic = useHaptic();
  const queryClient = useQueryClient();
  const update = useMutation({ ...updateCalendarEventMutation(), meta: OWN_FEEDBACK });
  const layer = useMutation({ ...changeCalendarLayerItemMutation(), meta: OWN_FEEDBACK });
  const remove = useMutation({ ...deleteCalendarEventMutation(), meta: OWN_FEEDBACK });
  const [moved, setMoved] = useState<ReadonlyMap<string, Span>>(new Map());
  const [deleted, setDeleted] = useState<ReadonlySet<string>>(new Set());
  const [problem, setProblem] = useState<Problem | null>(null);

  const shown = useMemo(
    () =>
      items
        .filter((item) => !deleted.has(item.key))
        .map((item) => {
          const span = moved.get(item.key);
          return span ? { ...item, ...span } : item;
        }),
    [items, moved, deleted],
  );

  const place = (key: string, span: Span | null): void =>
    setMoved((current) => {
      const next = new Map(current);
      if (span) next.set(key, span);
      else next.delete(key);
      return next;
    });

  const send = async (change: Change, span: Span, kind: DragKind): Promise<void> => {
    if (change.kind === "event") {
      await update.mutateAsync({
        path: { id: change.eventId },
        body: change.occurrence
          ? { ...span, scope: "this", occurrence: change.occurrence }
          : { ...span, scope: "all" },
      });
      return;
    }
    await layer.mutateAsync({
      path: { layer: change.layer },
      body: {
        ...span,
        itemId: change.itemId,
        allDay: change.allDay,
        kind: kind === "resize" ? "resize" : "move",
      },
    });
  };

  const run = async (
    key: string,
    optimistic: Span,
    work: () => Promise<void>,
  ): Promise<boolean> => {
    setProblem(null);
    place(key, optimistic);
    try {
      await work();
      await refreshCalendar(queryClient);
      return true;
    } catch (error: unknown) {
      haptic("error");
      setProblem(toProblem(error));
      return false;
    } finally {
      place(key, null);
    }
  };

  const reschedule = async (item: GridItem, span: Span, kind: DragKind): Promise<void> => {
    if (span.start === item.start && span.end === item.end) return;
    const change = changeOf(item, span);
    haptic("light");
    if (!(await run(item.key, span, () => send(change, change.next, kind)))) return;
    const when = item.allDay
      ? formatDay(span.start.slice(0, 10), locale, {
          weekday: "short",
          day: "numeric",
          month: "short",
        })
      : `${formatDay(span.start.slice(0, 10), locale, { weekday: "short" })} ${formatClock(
          minutesOf(kind === "resize" ? span.end : span.start),
          context.settings.hour24,
        )}`;
    toast.show(t(kind === "resize" ? "resized" : "moved", { when }), {
      label: t("undo"),
      icon: ArrowUUpLeft,
      onClick: () =>
        void run(item.key, { start: item.start, end: item.end }, () =>
          send(change, change.previous, kind),
        ),
    });
  };

  /** Module items are deleted in their module */
  const discard = (item: GridItem): void => {
    const occurrence = eventOf(item);
    if (!occurrence) return;
    const hide = (on: boolean): void =>
      setDeleted((current) => {
        const next = new Set(current);
        if (on) next.add(item.key);
        else next.delete(item.key);
        return next;
      });
    hide(true);
    haptic("light");
    const timer = setTimeout(() => {
      remove.mutate(
        {
          path: { id: occurrence.eventId },
          query:
            occurrence.recurring && occurrence.recurrenceId
              ? { scope: "this", occurrence: occurrence.recurrenceId }
              : { scope: "all" },
        },
        {
          onSuccess: () => void refreshCalendar(queryClient).then(() => hide(false)),
          onError: (error) => {
            hide(false);
            setProblem(toProblem(error));
          },
        },
      );
    }, UNDO_MS);
    toast.show(t("deleted", { title: item.title }), {
      label: t("undo"),
      icon: ArrowUUpLeft,
      onClick: () => {
        clearTimeout(timer);
        hide(false);
      },
    });
  };

  return { items: shown, reschedule, discard, problem };
}
