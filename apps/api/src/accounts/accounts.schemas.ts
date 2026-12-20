import { AccountRightsSchema } from "@mosaic/core";
import { REGISTRATION_MODES } from "@mosaic/instance";
import { z } from "zod";
import { AccountUsageSchema } from "./rights.schemas.ts";

const MAX_INVITE_USES = 20;
const MAX_INVITE_DAYS = 30;

const AccountSpendSchema = z
  .object({
    /** the last 30 days, calls with a known price only */
    recentRub: z.number(),
    totalRub: z.number(),
    /** calls of the last 30 days whose price is unknown */
    unpricedCalls: z.number().int(),
  })
  .meta({ id: "ManagedAccountSpend" });

const AccountVolumeSchema = z
  .object({
    chats: z.number().int(),
    messages: z.number().int(),
    files: z.number().int(),
    storageBytes: z.number().int(),
    jobs: z.number().int(),
  })
  .meta({ id: "ManagedAccountVolume" });

export const ManagedAccountSchema = z
  .object({
    id: z.uuid(),
    telegramId: z.string(),
    /** as Telegram named the person when the account was made */
    name: z.string().nullable(),
    username: z.string().nullable(),
    /** the address of the picture from Telegram; null: initials */
    avatar: z.string().nullable(),
    role: z.enum(["administrator", "user"]),
    since: z.date(),
    blockedAt: z.date().nullable(),
    /** the account of the one asking */
    you: z.boolean(),
    /** the label of the invitation it came by */
    invitedAs: z.string().nullable(),
    /** what it may do; null for the administrator, who may do everything */
    rights: AccountRightsSchema.nullable(),
    /** what the keys of the administrator cost it in the current calendar month */
    sharedSpentRub: z.number(),
    usage: AccountUsageSchema,
    activeAt: z.date().nullable(),
    spend: AccountSpendSchema,
    volume: AccountVolumeSchema,
    /** error codes of the last 30 days; never what the errors were about */
    errors: z.array(z.object({ code: z.string(), count: z.number().int() })),
  })
  .meta({ id: "ManagedAccount" });

export const ManagedAccountListSchema = z
  .object({ items: z.array(ManagedAccountSchema) })
  .meta({ id: "ManagedAccountList" });

export const RegistrationSchema = z
  .object({
    mode: z.enum(REGISTRATION_MODES),
    /** the bot is on, so invitation links can be made */
    bot: z.boolean(),
  })
  .meta({ id: "Registration" });

export const RegistrationBodySchema = z
  .object({ mode: z.enum(REGISTRATION_MODES) })
  .meta({ id: "SetRegistrationBody" });

export const InviteSchema = z
  .object({
    id: z.uuid(),
    label: z.string(),
    /** the profile its rights were copied from; null: the least a new account gets */
    profileName: z.string().nullable(),
    /** the first characters of the code */
    prefix: z.string(),
    maxUses: z.number().int(),
    uses: z.number().int(),
    state: z.enum(["active", "used", "expired", "revoked"]),
    expiresAt: z.date(),
    createdAt: z.date(),
  })
  .meta({ id: "Invite" });

export const InviteListSchema = z
  .object({ items: z.array(InviteSchema) })
  .meta({ id: "InviteList" });

export const CreateInviteBodySchema = z
  .object({
    /** who it is for, shown to administrators only */
    label: z.string().trim().max(80).default(""),
    maxUses: z.number().int().min(1).max(MAX_INVITE_USES).default(1),
    expiresInDays: z.number().int().min(1).max(MAX_INVITE_DAYS).default(7),
    /** whose rights the new account gets; null: the least there is */
    profileId: z.uuid().nullable().default(null),
  })
  .meta({ id: "CreateInviteBody" });

export const CreatedInviteSchema = z
  .object({
    invite: InviteSchema,
    /** opens the bot with the invitation; shown in this answer only */
    botLink: z.string(),
    /** opens the Mini App with it; null unless the bot has a main Mini App */
    miniAppLink: z.string().nullable(),
  })
  .meta({ id: "CreatedInvite" });

export const DeletedAccountSchema = z
  .object({
    /** rows and objects removed, by place: numbers only */
    deleted: z.record(z.string(), z.number().int()),
  })
  .meta({ id: "DeletedAccount" });
