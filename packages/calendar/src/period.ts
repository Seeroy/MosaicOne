import type { Database } from "@mosaic/core";
import { utcToLocal } from "@mosaic/scheduler";
import { type AgendaDay, type AgendaEntry, agendaDays, type AgendaItem } from "./agenda.ts";
import { type LayerHost, listLayers, loadLayerItems } from "./layers.ts";
import type { Occurrence } from "./expand.ts";
import { dayBounds, listOccurrences } from "./reading.ts";
import { getSettings } from "./settings.ts";
import type { Owner } from "./owner.ts";
import { occurrenceView } from "./views.ts";

// calendars the owner hid are left out, as in the web calendar
const shownEvents = (
  occurrences: readonly Occurrence[],
  timeZone: string,
  hiddenCalendars: readonly string[],
): AgendaItem[] =>
  occurrences
    .filter((item) => !hiddenCalendars.includes(item.calendarId))
    .map((item): AgendaItem => {
      const view = occurrenceView(item);
      return {
        title: view.title,
        location: view.location,
        allDay: view.allDay,
        // an event keeps its own zone, the chat speaks the owner's
        start: view.allDay ? view.start : utcToLocal(view.startsAt, timeZone),
        end: view.allDay ? view.end : utcToLocal(view.endsAt, timeZone),
        done: false,
      };
    });

/** The events of one day without the layers of modules, all-day ones first */
export async function loadDayEvents(
  prisma: Database,
  timeZone: string,
  date: string,
): Promise<readonly AgendaEntry[]> {
  const [settings, occurrences] = await Promise.all([
    getSettings(prisma),
    listOccurrences(prisma, dayBounds(timeZone, date, date)),
  ]);
  const events = shownEvents(occurrences, timeZone, settings.hiddenCalendars);
  return agendaDays({ from: date, to: date }, events)[0]?.entries ?? [];
}

/** hidden layers are left out, as in the web calendar */
export async function loadAgenda(
  prisma: Database,
  modules: LayerHost,
  owner: Owner,
  range: { from: string; to: string },
): Promise<{ days: AgendaDay[]; failed: string[] }> {
  const settings = await getSettings(prisma);
  const layers = listLayers(modules, owner.language).filter(
    (layer) => !settings.hiddenLayers.includes(layer.key),
  );
  const [occurrences, extra] = await Promise.all([
    listOccurrences(prisma, dayBounds(owner.timeZone, range.from, range.to)),
    loadLayerItems(
      modules,
      owner,
      range,
      layers.map((layer) => layer.key),
    ),
  ]);
  const events = shownEvents(occurrences, owner.timeZone, settings.hiddenCalendars);
  const marked = extra.items.map((item): AgendaItem => ({
    title: item.title,
    location: "",
    allDay: item.allDay,
    start: item.start,
    end: item.end,
    done: item.done === true,
    ...(item.actions && { actions: item.actions }),
  }));
  return {
    days: agendaDays(range, [...events, ...marked]),
    failed: layers.filter((layer) => extra.failed.includes(layer.key)).map((layer) => layer.title),
  };
}
