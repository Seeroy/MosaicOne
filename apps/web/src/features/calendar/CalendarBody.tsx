"use client";

import type { Calendar } from "@mosaic/api-client";
import type { Period } from "@mosaic/calendar/phrase";
import { cn } from "@mosaic/ui/lib/utils";
import { WarningCircle } from "@phosphor-icons/react";
import { useLocale, useTranslations } from "next-intl";
import { parseAsString, parseAsStringLiteral, useQueryState } from "nuqs";
import { startTransition, useCallback, useEffect, useState, ViewTransition } from "react";
import { ProblemNotice } from "@/shared/errors/ProblemNotice";
import { FailureNotice } from "@/shared/errors/FailureNotice";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery.ts";
import { DIRECTED, markDirection } from "@/shared/navigation/transitions";
import { useOpenItem } from "@/shared/navigation/useOpenItem";
import { toastStore } from "@/shared/toast/toast-store";
import { eventOf, type GridItem, sharedOf } from "./calendar-items.ts";
import {
  columnsOf,
  fetchRange,
  periodTitle,
  shiftPeriod,
  type View,
  VIEWS,
} from "./calendar-dates.ts";
import { CalendarHeader } from "./CalendarHeader";
import { CalendarList } from "./CalendarList";
import { type CalendarPanel, CalendarPanels } from "./CalendarPanels";
import { CalendarView } from "./CalendarView";
import type { NewSlot } from "./drop.ts";
import { EventDialog } from "./EventDialog";
import type { EventDialogTarget } from "./event-form.ts";
import type { DragKind, Span } from "./gestures.ts";
import { LayerItemDialog } from "./LayerItemDialog";
import { LayerList } from "./LayerList";
import { MiniCalendar } from "./MiniCalendar";
import { PeriodSearch } from "./PeriodSearch";
import { SharedCalendarList } from "./SharedCalendarList";
import { SharedEventDialog } from "./SharedEventDialog";
import type { SharedEventTarget } from "./shared-event-target.ts";
import { TodayPanel } from "./TodayPanel";
import { type CalendarContext, useGridItems, useSharedCalendars } from "./useCalendar.ts";
import { useReschedule } from "./useReschedule.ts";
import { useViewKeys } from "./useViewKeys.ts";

const NARROW = "(max-width: 767px)";

const DATE = /^\d{4}-\d{2}-\d{2}$/;

export function CalendarBody({
  context,
  calendars,
}: {
  context: CalendarContext;
  calendars: readonly Calendar[];
}) {
  const t = useTranslations("calendar");
  const locale = useLocale();
  // phone and desktop have separate default view settings
  const narrow = useMediaQuery(NARROW);
  const { settings } = context;

  const [urlView, setUrlView] = useQueryState("view", parseAsStringLiteral(VIEWS));
  const [urlDate, setUrlDate] = useQueryState("date", parseAsString);
  const view: View = urlView ?? (narrow ? settings.defaultViewMobile : settings.defaultViewDesktop);
  const date = urlDate !== null && DATE.test(urlDate) ? urlDate : context.today;

  const [creating, setCreating] = useState<NewSlot | null>(null);
  // `?event=<key>` gives an event its own link and makes Back close it
  const event = useOpenItem("event");
  const [layerItem, setLayerItem] = useState<GridItem | null>(null);
  const [panel, setPanel] = useState<CalendarPanel | null>(null);
  const [sharedTarget, setSharedTarget] = useState<SharedEventTarget | null>(null);
  const sharedCalendars = useSharedCalendars().data?.calendars ?? [];

  const range = fetchRange(view, date, settings);
  const { items, events, loaded, isFetching, error, failed } = useGridItems(
    range,
    context,
    calendars,
    sharedCalendars,
  );
  // the day view of today is the "Today" screen, same grid plus the side panel
  const isToday = view === "day" && date === context.today;
  const linked =
    event.id === null ? null : (events.find((occurrence) => occurrence.key === event.id) ?? null);
  const target: EventDialogTarget | null = creating
    ? { mode: "create", ...creating }
    : linked
      ? { mode: "edit", occurrence: linked }
      : null;
  const missing = event.id !== null && !linked && loaded && !isFetching;
  useEffect(() => {
    if (!missing) return;
    toastStore.show(t("eventNotFound"));
    event.close();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [missing]);

  const goTo = useCallback(
    (next: string): void => void setUrlDate(next === context.today ? null : next),
    [setUrlDate, context.today],
  );
  const step = useCallback(
    (direction: 1 | -1): void =>
      startTransition(() => {
        markDirection(direction > 0);
        goTo(shiftPeriod(view, date, direction));
      }),
    [goTo, view, date],
  );
  const openDay = (day: string): void => {
    void setUrlView("day");
    goTo(day);
  };

  const setView = (next: View): void => void setUrlView(next);
  const createAtNine = (): void => setCreating({ date, startMin: 9 * 60 });
  useViewKeys({
    blocked: target !== null || panel !== null || layerItem !== null,
    onView: setView,
    onToday: () => goTo(context.today),
    onStep: step,
    onCreate: createAtNine,
  });

  const grid = useReschedule(items, context);
  const reschedule = (item: GridItem, span: Span, kind: DragKind): void =>
    void grid.reschedule(item, span, kind);

  const open = (item: GridItem): void => {
    const occurrence = eventOf(item);
    const shared = sharedOf(item);
    setPanel(null);
    if (shared)
      setSharedTarget({
        mode: "open",
        calendarId: shared.calendarId,
        eventId: shared.eventId,
        title: shared.title,
      });
    else if (occurrence) event.open(occurrence.key);
    else setLayerItem(item);
  };
  const openPeriod = (period: Period): void => {
    void setUrlView(period.view);
    goTo(period.date);
    setPanel(null);
  };
  const days = columnsOf(view, date, settings);

  const sidebar = (
    <>
      <PeriodSearch today={context.today} onPick={openPeriod} />
      <MiniCalendar
        date={date}
        shown={view === "month" || view === "year" ? [] : view === "schedule" ? [date] : days}
        today={context.today}
        weekStart={settings.weekStart}
        weekNumbers={settings.weekNumbers}
        onPick={(day) => {
          goTo(day);
          setPanel(null);
        }}
      />
      <CalendarList calendars={calendars} context={context} />
      <SharedCalendarList
        calendars={sharedCalendars}
        context={context}
        onCreate={(calendar) => setSharedTarget({ mode: "create", calendar, date })}
      />
      <LayerList context={context} />
    </>
  );

  return (
    <div className="flex h-full min-h-0 flex-col gap-3 p-3 sm:p-5">
      <CalendarHeader
        title={periodTitle(view, date, locale, settings)}
        view={view}
        isToday={isToday}
        onView={setView}
        onToday={() => goTo(context.today)}
        onStep={step}
        onCreate={createAtNine}
        onPanel={setPanel}
      />

      <FailureNotice error={error} />
      {grid.problem && <ProblemNotice problem={grid.problem} />}
      {failed.length > 0 && (
        <p role="status" className="text-muted-foreground flex items-center gap-2 text-sm">
          <WarningCircle weight="duotone" className="text-danger size-4" aria-hidden="true" />
          {t("layers.failed", { names: failed.join(", ") })}
        </p>
      )}

      <div
        className={cn(
          "grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[248px_minmax(0,1fr)]",
          isToday && "xl:grid-cols-[248px_minmax(0,1fr)_320px]",
        )}
      >
        <aside className="bg-surface-solid border-border hidden flex-col gap-5 overflow-y-auto rounded-card border p-4 shadow-(--elev-card) lg:flex">
          {sidebar}
        </aside>
        <main
          aria-busy={isFetching}
          aria-label={t("title")}
          className="bg-surface-solid border-border min-h-0 min-w-0 overflow-hidden rounded-card border shadow-(--elev-card)"
        >
          <ViewTransition default="none" update={DIRECTED}>
            <div className="h-full min-h-0">
              <CalendarView
                view={view}
                date={date}
                items={grid.items}
                context={context}
                onView={setView}
                onPeriod={openPeriod}
                onCreate={setCreating}
                onOpen={open}
                onOpenDay={openDay}
                onReschedule={reschedule}
                onDelete={grid.discard}
                onStep={step}
              />
            </div>
          </ViewTransition>
        </main>
        {isToday && (
          <aside className="bg-surface-solid border-border rounded-card hidden min-h-0 overflow-y-auto border p-4 shadow-(--elev-card) xl:block">
            <TodayPanel items={grid.items} context={context} onOpen={open} />
          </aside>
        )}
      </div>

      <EventDialog
        target={target}
        calendars={calendars}
        context={context}
        onClose={() => {
          if (creating) setCreating(null);
          else event.close();
        }}
      />

      <SharedEventDialog target={sharedTarget} onClose={() => setSharedTarget(null)} />

      <LayerItemDialog item={layerItem} context={context} onClose={() => setLayerItem(null)} />

      <CalendarPanels
        panel={panel}
        items={grid.items}
        context={context}
        sidebar={sidebar}
        onOpen={open}
        onClose={() => setPanel(null)}
      />
    </div>
  );
}
