import { z } from "zod";

/** `YYYY-MM-DD` for a whole day, `YYYY-MM-DDTHH:mm` for a moment on the wall clock of the item's zone */
const Moment = z.string().regex(/^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2})?$/);

const Shared = {
  /** the same in every export, so a second import updates instead of doubling */
  uid: z.string().min(1).max(200),
  title: z.string().min(1).max(500),
  notes: z.string().max(10_000).optional(),
  /** IANA name of the wall clock the moments are written on */
  timeZone: z.string().min(1).max(64),
  /** minutes before the start (or the due moment) */
  reminders: z.array(z.number().int().min(-1439).max(40_320)).max(10).optional(),
};

/** One thing of a module that a calendar application understands */
export const IcsItemSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("event"),
    ...Shared,
    location: z.string().max(500).optional(),
    start: Moment,
    /** for a whole day the last day, inclusive */
    end: Moment,
    /** as the scheduler takes it: FREQ, INTERVAL, BYDAY, COUNT, UNTIL */
    rrule: z.string().max(300).optional(),
    /** occurrences of the repeat that do not happen, as the rule names them */
    except: z.array(Moment).max(1000).optional(),
    /** this item replaces the occurrence of the series with the same `uid` */
    recurrenceId: Moment.optional(),
    busy: z.boolean().optional(),
  }),
  z.object({
    type: z.literal("todo"),
    ...Shared,
    due: Moment.optional(),
    /** ISO 8601 UTC; present for something that is done */
    completedAt: z.iso.datetime().optional(),
    /** 1 is the highest, 9 the lowest, as iCalendar counts */
    priority: z.number().int().min(1).max(9).optional(),
  }),
]);

export type IcsItem = z.infer<typeof IcsItemSchema>;

// no segment starts with a dot, so a path cannot climb out of the module's folder in the archive
const ExportPath = z
  .string()
  .max(200)
  .regex(
    /^[\p{L}\p{N}_-][\p{L}\p{N}._ -]*(\/[\p{L}\p{N}_-][\p{L}\p{N}._ -]*)*$/u,
    "a relative path",
  );

export const DataExportSchema = z.object({
  /** written as `export.json` of the module */
  data: z.json().optional(),
  /** readable files, e.g. notes as Markdown */
  files: z
    .array(z.object({ path: ExportPath, content: z.string().max(5_000_000) }))
    .max(5000)
    .optional(),
  /** written as `calendar.ics` of the module */
  calendar: z.array(IcsItemSchema).max(20_000).optional(),
});

export type DataExport = z.infer<typeof DataExportSchema>;

export interface DataExportRequest {
  userId: string;
  locale: string;
  timeZone: string;
}

/** What the module adds to the owner's export of all data, besides its tables, which the core exports itself */
export type DataExportProvider = (request: DataExportRequest) => Promise<DataExport>;
