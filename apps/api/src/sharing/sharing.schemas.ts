import { z } from "zod";

const Localized = z.object({ ru: z.string(), en: z.string() });

const PersonSchema = z
  .object({
    id: z.uuid(),
    name: z.string(),
    /** the address of the picture, only for people who share with the one asking; else null */
    avatar: z.string().nullable(),
  })
  .meta({ id: "SharePerson" });

export const PeopleSchema = z.object({ items: z.array(PersonSchema) }).meta({ id: "SharePeople" });

export const MutedSendersSchema = z
  .object({ items: z.array(PersonSchema) })
  .meta({ id: "MutedShareSenders" });

const ShareShape = {
  id: z.uuid(),
  /** `core` or the slug of a module */
  space: z.string(),
  kind: z.string(),
  resourceId: z.string(),
  /** what the owner calls it; null when its module cannot tell any more */
  title: z.string().nullable(),
  kindTitle: Localized,
  level: z.enum(["read", "write"]),
  state: z.enum(["offered", "active"]),
  /** the owner lets the assistant of the recipient read it */
  assistant: z.boolean(),
  createdAt: z.date(),
  acceptedAt: z.date().nullable(),
};

export const GivenShareSchema = z
  .object({
    ...ShareShape,
    recipient: PersonSchema,
    /** the owner hears of changes this person makes inside, gathered into one notice an hour */
    notifyOwner: z.boolean(),
  })
  .meta({ id: "GivenShare" });

export const ReceivedShareSchema = z
  .object({
    ...ShareShape,
    owner: PersonSchema,
    /** the recipient counts it in their own calendar and free time */
    inBrief: z.boolean(),
    /** the offer was accepted but cannot be used now: the owner is blocked, has lost the right or the package is off */
    suspended: z.boolean(),
  })
  .meta({ id: "ReceivedShare" });

export const GivenSharesSchema = z
  .object({ items: z.array(GivenShareSchema) })
  .meta({ id: "GivenShares" });

export const ReceivedSharesSchema = z
  .object({ items: z.array(ReceivedShareSchema) })
  .meta({ id: "ReceivedShares" });

export const GivenQuerySchema = z.object({
  space: z.string().min(1).max(60).optional(),
  kind: z.string().min(1).max(40).optional(),
  resourceId: z.string().min(1).max(200).optional(),
});

export const OfferBodySchema = z
  .object({
    recipientId: z.uuid(),
    space: z.string().min(1).max(60),
    kind: z.string().min(1).max(40),
    resourceId: z.string().min(1).max(200),
    assistant: z.boolean().default(false),
    /** `write` only where the kind lets a writer change something; the person who offers chooses */
    level: z.enum(["read", "write"]).default("read"),
  })
  .meta({ id: "OfferShareBody" });

export const OfferedShareSchema = z.object({ id: z.uuid() }).meta({ id: "OfferedShare" });

export const AssistantBodySchema = z
  .object({ assistant: z.boolean() })
  .meta({ id: "ShareAssistantBody" });

export const InBriefBodySchema = z
  .object({ inBrief: z.boolean() })
  .meta({ id: "ShareInBriefBody" });

export const LevelBodySchema = z
  .object({ level: z.enum(["read", "write"]) })
  .meta({ id: "ShareLevelBody" });

export const NotifyOwnerBodySchema = z
  .object({ notifyOwner: z.boolean() })
  .meta({ id: "ShareNotifyOwnerBody" });
