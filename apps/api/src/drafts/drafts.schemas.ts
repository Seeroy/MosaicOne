import { FormFieldSchema } from "@mosaic/renderer";
import { z } from "zod";

const Localized = z.object({ ru: z.string(), en: z.string() });
const Payload = z.record(z.string(), z.json());

export const ModuleDraftViewSchema = z
  .object({
    id: z.uuid(),
    module: z.object({ slug: z.string(), name: Localized, tileColor: z.string() }),
    /** a draft of an entity, or a write of a tool pressed on a screen of the module */
    kind: z.enum(["entity", "tool"]),
    name: z.string(),
    /** what the card is headed with, in the owner's language */
    title: z.string(),
    status: z.enum(["pending", "saving", "saved", "declined", "undone"]),
    origin: z.enum(["module", "screen"]),
    /** the record as it will be written: the editor starts from it and sends it back whole */
    payload: Payload,
    /** the confirmation deletes something */
    destructive: z.boolean(),
    rows: z.array(z.object({ label: z.string(), value: z.string() })),
    /** the card the entity's own view drew, a UI schema; null for the plain card of `rows` */
    card: z.record(z.string(), z.unknown()).nullable(),
    /** the editor of the payload; empty for a tool write, which cannot be changed */
    fields: z.array(FormFieldSchema),
    /** what the module's `evaluate` found: a similar record and a note for the owner */
    duplicate: z.boolean(),
    note: z.string().nullable(),
    /** the module is off: the draft waits, it cannot be saved or edited */
    available: z.boolean(),
    /** the owner's yes was given but the process died before the module answered */
    interrupted: z.boolean(),
    /** the redacted reason the last attempt to save failed */
    error: z.string().nullable(),
    createdAt: z.date(),
    expiresAt: z.date(),
    /** the end of the "Undo" window of a reversible write */
    undoUntil: z.date().nullable(),
  })
  .meta({ id: "ModuleDraft" });

export type ModuleDraftView = z.output<typeof ModuleDraftViewSchema>;

export const ModuleDraftListSchema = z
  .object({ drafts: z.array(ModuleDraftViewSchema) })
  .meta({ id: "ModuleDraftList" });

export const CreateDraftSchema = z
  .object({ module: z.string().min(1), entity: z.string().min(1), payload: Payload })
  .meta({ id: "ModuleDraftCreate" });

export const UpdateDraftSchema = z.object({ payload: Payload }).meta({ id: "ModuleDraftUpdate" });

export const DraftDecisionSchema = z
  .object({ approve: z.boolean() })
  .meta({ id: "ModuleDraftDecision" });

export const ModuleActionSchema = z
  .object({ module: z.string().min(1), tool: z.string().min(1), input: Payload })
  .meta({ id: "ModuleAction" });

export const ModuleActionResultSchema = z
  .object({
    /** `done`: the tool ran; `confirm`: nothing ran, the draft waits for the owner's decision */
    outcome: z.enum(["done", "confirm"]),
    /** what the tool answered when it ran */
    result: z.unknown().nullable(),
    /** the card to confirm, or the record that "Undo" takes back; null after a read */
    draft: ModuleDraftViewSchema.nullable(),
  })
  .meta({ id: "ModuleActionResult" });
