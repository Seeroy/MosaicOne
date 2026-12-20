import { PAGE_KEY } from "@mosaic/agent";
import { z } from "zod";
import { WidgetProblemSchema } from "./home.schemas.ts";

export const PinPageBodySchema = z.object({ artifactId: z.uuid() }).meta({ id: "HomePinPageBody" });

const PageRequestSchema = z
  .object({
    /** the name the page asks for it by */
    as: z.string(),
    tool: z.string(),
    /** the module of the tool, null for a tool of the core */
    module: z.string().nullable(),
    input: z.record(z.string(), z.unknown()),
    /** the tool is not there now, or no longer only reads */
    unavailable: z.boolean(),
  })
  .meta({ id: "HomePageRequest" });

export const HomePageStatusSchema = z
  .object({
    widgetId: z.string(),
    artifactId: z.uuid(),
    title: z.string(),
    /** the latest version of the page; null when the artifact is in the trash or gone */
    page: z.object({ versionId: z.uuid(), version: z.number().int(), html: z.string() }).nullable(),
    requests: z.array(PageRequestSchema),
    /** names the list above; a consent sends it back, so that nothing else gets allowed */
    digest: z.string(),
    access: z.enum(["none", "needed", "granted"]),
    /** it was allowed for an earlier version of the page */
    changed: z.boolean(),
  })
  .meta({ id: "HomePageStatus" });

export const AllowPageBodySchema = z
  .object({
    /** the version the owner was shown */
    versionId: z.uuid(),
    /** the list of data the owner was shown */
    digest: z.string().max(128),
  })
  .meta({ id: "HomePageAllowBody" });

export const PageDataQuerySchema = z.object({
  /** the version the frame runs; data goes only to the allowed one */
  versionId: z.uuid(),
});

export const HomePageDataSchema = z
  .object({
    /** the answer of every request by its name; the last one that worked, null when there is none */
    data: z.record(z.string(), z.unknown()).nullable(),
    problem: WidgetProblemSchema.nullable(),
    computedAt: z.date(),
    /** asking again sooner than this after `computedAt` brings the same result */
    floorSeconds: z.number().int(),
  })
  .meta({ id: "HomePageData" });

export const StorageQuerySchema = z.object({
  /** set by the screen for a frame it gives data: such a page keeps its things apart */
  versionId: z.uuid().optional(),
});

export const StorageKeySchema = z.string().regex(PAGE_KEY);

// the size is checked where it is saved, so that a page learns its storage refused it
export const StorageValueBodySchema = z
  .object({ value: z.json() })
  .meta({ id: "PageStorageValueBody" });

export const PageStorageSchema = z
  .object({ entries: z.record(z.string(), z.unknown()) })
  .meta({ id: "PageStorage" });

export const PageStorageDoneSchema = z
  .object({ done: z.boolean() })
  .meta({ id: "PageStorageDone" });

export const PageStorageClearedSchema = z
  .object({ removed: z.number().int() })
  .meta({ id: "PageStorageCleared" });
