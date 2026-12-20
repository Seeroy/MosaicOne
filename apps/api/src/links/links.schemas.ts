import { z } from "zod";

const RefShape = {
  /** `<module id>/<entity>`, such as `mosaic.tasks/task` */
  type: z.string().trim().min(3).max(120),
  /** the module's own id of the thing */
  id: z.string().min(1).max(200),
};

const RecordRefSchema = z.object(RefShape).meta({ id: "RecordRef" });

export const RecordQuerySchema = z.object(RefShape);

export const CandidatesQuerySchema = z.object({
  ...RefShape,
  query: z.string().trim().max(200).default(""),
  /** records per kind */
  limit: z.coerce.number().int().min(1).max(20).default(6),
});

export const CreateLinkBodySchema = z
  .object({ from: RecordRefSchema, to: RecordRefSchema })
  .meta({ id: "CreateLinkBody" });

const Localized = z.object({ ru: z.string(), en: z.string() });

export const LinkKindSchema = z
  .object({
    type: z.string(),
    module: z.object({ slug: z.string(), name: Localized }),
    tile: z.object({ color: z.string(), icon: z.string() }),
    /** one record of the kind */
    title: Localized,
    /** a name from the icon set of the UI schema */
    icon: z.string(),
  })
  .meta({ id: "LinkKind" });

const FoundShape = {
  type: z.string(),
  id: z.string(),
  title: z.string(),
  subtitle: z.string().optional(),
  /** done, archived or past */
  muted: z.boolean(),
  /** the screen that opens the record */
  path: z.string().nullable(),
};

const LinkShape = { linkId: z.uuid(), type: z.string(), id: z.string() };

export const LinkedRecordSchema = z
  .discriminatedUnion("state", [
    z.object({ ...FoundShape, state: z.literal("ok"), linkId: z.uuid(), kind: LinkKindSchema }),
    /** its module answers and has no such record any more */
    z.object({ ...LinkShape, state: z.literal("gone"), kind: LinkKindSchema }),
    /** its module is off, removed or did not answer */
    z.object({ ...LinkShape, state: z.literal("unavailable") }),
  ])
  .meta({ id: "LinkedRecord" });

export const RecordLinksSchema = z
  .object({ items: z.array(LinkedRecordSchema) })
  .meta({ id: "RecordLinks" });

export const LinkCandidatesSchema = z
  .object({
    groups: z.array(z.object({ kind: LinkKindSchema, records: z.array(z.object(FoundShape)) })),
    /** kinds whose module did not answer */
    failed: z.array(LinkKindSchema),
  })
  .meta({ id: "LinkCandidates" });

export const CreatedLinkSchema = z
  .object({
    linkId: z.uuid(),
    /** false: the two were linked already */
    created: z.boolean(),
  })
  .meta({ id: "CreatedLink" });
