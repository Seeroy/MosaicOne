"use client";

import {
  type Calendar,
  type CalendarOccurrence,
  listCalendarLayerItemsOptions,
  listCalendarLayersOptions,
  listSharedCalendarEventsOptions,
  listSharedCalendarsOptions,
  type SharedCalendar,
  type SharedCalendarOccurrence,
  type ProblemDetails,
  type CalendarSettingsView,
  getCalendarSettingsOptions,
  getCalendarSettingsQueryKey,
  listCalendarEventsOptions,
  listCalendarsOptions,
  updateCalendarSettingsMutation,
} from "@mosaic/api-client";
import { type QueryClient, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo } from "react";
import type { MutationFeedback } from "@/shared/api/mutation-feedback";
import { operationOf } from "@/shared/api/query-operation";
import { todayIn } from "./calendar-dates";
import { type GridItem, toGridItem, toLayerGridItem, toSharedGridItem } from "./calendar-items";

export interface CalendarContext {
  timeZone: string;
  settings: CalendarSettingsView["settings"];
  today: string;
}

export function useCalendarContext(): { context: CalendarContext | null; error: unknown } {
  const query = useQuery(getCalendarSettingsOptions());
  const data = query.data;
  const context = useMemo<CalendarContext | null>(
    () =>
      data
        ? { timeZone: data.timeZone, settings: data.settings, today: todayIn(data.timeZone) }
        : null,
    [data],
  );
  return { context, error: query.error };
}

export function useSaveSettings(meta: MutationFeedback) {
  const queryClient = useQueryClient();
  return useMutation({
    ...updateCalendarSettingsMutation(),
    meta,
    onSuccess: (view) => queryClient.setQueryData(getCalendarSettingsQueryKey(), view),
  });
}

export const useCalendars = () => useQuery(listCalendarsOptions());

/** The calendars other people shared with the account; the api answers an empty list when there are none */
export const useSharedCalendars = () => useQuery(listSharedCalendarsOptions());

export const useLayers = () => useQuery(listCalendarLayersOptions());

const NO_EVENTS: readonly CalendarOccurrence[] = [];
const NO_SHARED_EVENTS: readonly SharedCalendarOccurrence[] = [];
const NO_SHARED: readonly SharedCalendar[] = [];

/** Hidden calendars and layers are left out, hidden layers are not requested */
export function useGridItems(
  range: { from: string; to: string },
  context: CalendarContext,
  calendars: readonly Calendar[],
  shared: readonly SharedCalendar[] = NO_SHARED,
): {
  items: GridItem[];
  /** every event of the period, those of hidden calendars too: a link opens them */
  events: readonly CalendarOccurrence[];
  /** the same for what other people shared */
  sharedEvents: readonly SharedCalendarOccurrence[];
  /** the events of the period have come at least once */
  loaded: boolean;
  isFetching: boolean;
  error: ProblemDetails | null;
  /** titles of the layers that did not answer */
  failed: string[];
} {
  const events = useQuery({
    ...listCalendarEventsOptions({ query: range }),
    // keeping old data while new data loads stops the grid from blinking
    placeholderData: (previous) => previous,
  });
  const sharedQuery = useQuery({
    ...listSharedCalendarEventsOptions({ query: range }),
    enabled: shared.length > 0,
    placeholderData: (previous) => previous,
  });
  const layers = useLayers().data?.layers;
  const { hiddenCalendars, hiddenLayers } = context.settings;
  const shown = useMemo(
    () => (layers ?? []).filter((layer) => !hiddenLayers.includes(layer.key)),
    [layers, hiddenLayers],
  );
  const layerQuery = useQuery({
    ...listCalendarLayerItemsOptions({
      query: { ...range, layers: shown.map((layer) => layer.key).join(",") },
    }),
    enabled: shown.length > 0,
    placeholderData: (previous) => previous,
  });
  const found = events.data?.events;
  const sharedFound = shared.length > 0 ? sharedQuery.data?.events : undefined;
  const layerItems = shown.length > 0 ? layerQuery.data?.items : undefined;
  const items = useMemo(() => {
    const colors = new Map(calendars.map((calendar) => [calendar.id, calendar.color]));
    const byKey = new Map(shown.map((layer) => [layer.key, layer]));
    const sharedColors = new Map(shared.map((calendar) => [calendar.id, calendar.color]));
    return [
      ...(found ?? [])
        .filter((event) => !hiddenCalendars.includes(event.calendarId))
        .map((event) => toGridItem(event, context.timeZone, colors.get(event.calendarId))),
      ...(sharedFound ?? [])
        .filter((event) => !hiddenCalendars.includes(event.calendarId))
        .map((event) =>
          toSharedGridItem(event, context.timeZone, sharedColors.get(event.calendarId)),
        ),
      ...(layerItems ?? []).flatMap((item) => {
        const layer = byKey.get(item.layer);
        return layer ? [toLayerGridItem(item, layer)] : [];
      }),
    ];
  }, [found, sharedFound, shared, layerItems, shown, calendars, hiddenCalendars, context.timeZone]);
  const failed = (shown.length > 0 ? (layerQuery.data?.failed ?? []) : []).map(
    (key) => shown.find((layer) => layer.key === key)?.title ?? key,
  );
  return {
    loaded: events.isFetched,
    items,
    events: found ?? NO_EVENTS,
    sharedEvents: sharedFound ?? NO_SHARED_EVENTS,
    isFetching: events.isFetching || layerQuery.isFetching || sharedQuery.isFetching,
    error: events.error ?? layerQuery.error ?? sharedQuery.error,
    failed,
  };
}

const CALENDAR_QUERIES =
  /^(listCalendarEvents|getCalendarEvent|listCalendarLayerItems|listSharedCalendarEvents|getSharedCalendarEvent)$/;

export function refreshCalendar(queryClient: QueryClient): Promise<void> {
  return queryClient.invalidateQueries({
    predicate: ({ queryKey }) => CALENDAR_QUERIES.test(operationOf(queryKey) ?? ""),
  });
}
