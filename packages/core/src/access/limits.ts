import { HttpStatus } from "@nestjs/common";
import { z } from "zod";
import { defineErrorCodes } from "../errors/error-catalog.ts";

// the ceilings of an account beside its shared keys; the administrator has none of them (ADR-0078)

export const LimitErrors = defineErrorCodes({
  ACCOUNT_STORAGE_FULL: {
    status: HttpStatus.INSUFFICIENT_STORAGE,
    title: "The storage of your account is full",
  },
  ACCOUNT_FILE_TOO_LARGE: {
    status: HttpStatus.PAYLOAD_TOO_LARGE,
    title: "The file is larger than your account may keep",
  },
  AGENT_RUN_RATE_LIMITED: {
    status: HttpStatus.TOO_MANY_REQUESTS,
    title: "Too many answers were asked for in an hour",
  },
  WEB_SEARCH_RATE_LIMITED: {
    status: HttpStatus.TOO_MANY_REQUESTS,
    title: "The web searches of today are used up",
  },
  MODULE_NETWORK_RATE_LIMITED: {
    status: HttpStatus.TOO_MANY_REQUESTS,
    title: "The modules of your account call outside too often",
  },
  SHARES_LIMIT_REACHED: {
    status: HttpStatus.CONFLICT,
    title: "Your account shares as much as it may",
  },
  SHARE_OFFERS_PENDING_LIMIT: {
    status: HttpStatus.CONFLICT,
    title: "Too many of your offers still wait for an answer",
  },
  SHARE_OFFER_RATE_LIMITED: {
    status: HttpStatus.TOO_MANY_REQUESTS,
    title: "The offers of today are used up",
  },
});

export const MIB = 1024 * 1024;

/** the ranges an administrator may choose from; the upper bounds are those of the hub itself */
export const LIMIT_BOUNDS = {
  storageMb: { min: 1, max: 1024 * 1024 },
  fileMb: { min: 1, max: 25 },
  jobs: { min: 0, max: 30 },
  backgroundTasks: { min: 0, max: 3 },
  concurrentRuns: { min: 1, max: 4 },
  runsPerHour: { min: 1, max: 1000 },
  requestsPerMinute: { min: 60, max: 6000 },
  botPerMinute: { min: 5, max: 600 },
  webPerDay: { min: 1, max: 10_000 },
  networkPerMinute: { min: 1, max: 6000 },
  sharesGiven: { min: 0, max: 1000 },
  shareOffersPending: { min: 1, max: 200 },
  shareOffersPerDay: { min: 1, max: 200 },
} as const;

export type LimitKey = keyof typeof LIMIT_BOUNDS;

export const LIMIT_KEYS = [
  "storageMb",
  "fileMb",
  "jobs",
  "backgroundTasks",
  "concurrentRuns",
  "runsPerHour",
  "requestsPerMinute",
  "botPerMinute",
  "webPerDay",
  "networkPerMinute",
  "sharesGiven",
  "shareOffersPending",
  "shareOffersPerDay",
] as const satisfies readonly LimitKey[];

const bounded = (key: LimitKey): z.ZodNumber =>
  z.number().int().min(LIMIT_BOUNDS[key].min).max(LIMIT_BOUNDS[key].max);

export const AccountLimitsSchema = z
  .object({
    /** files, memory and what modules keep, in MiB */
    storageMb: bounded("storageMb"),
    /** the largest single file, in MiB */
    fileMb: bounded("fileMb"),
    /** jobs on a schedule */
    jobs: bounded("jobs"),
    /** unfinished background tasks */
    backgroundTasks: bounded("backgroundTasks"),
    /** answers of chats being written at once, further ones wait */
    concurrentRuns: bounded("concurrentRuns"),
    /** answers asked for in an hour */
    runsPerHour: bounded("runsPerHour"),
    /** requests of the web app, the Mini App and tokens in a minute */
    requestsPerMinute: bounded("requestsPerMinute"),
    /** messages and presses in the bot in a minute */
    botPerMinute: bounded("botPerMinute"),
    /** calls of the web tools of the agent in a day */
    webPerDay: bounded("webPerDay"),
    /** requests of modules to outside services in a minute */
    networkPerMinute: bounded("networkPerMinute"),
    /** things of the account others have or are offered, counted once for each person */
    sharesGiven: bounded("sharesGiven"),
    /** offers nobody has answered yet */
    shareOffersPending: bounded("shareOffersPending"),
    /** offers made in a day */
    shareOffersPerDay: bounded("shareOffersPerDay"),
  })
  .meta({ id: "AccountLimits" });
export type AccountLimits = z.output<typeof AccountLimitsSchema>;

/** what a new account starts with: 1 GB and 5 jobs are the owner's decision of ADR-0074 */
export const DEFAULT_LIMITS: AccountLimits = {
  storageMb: 1024,
  fileMb: 20,
  jobs: 5,
  backgroundTasks: 2,
  concurrentRuns: 2,
  runsPerHour: 60,
  requestsPerMinute: 600,
  botPerMinute: 30,
  webPerDay: 200,
  networkPerMinute: 120,
  sharesGiven: 100,
  shareOffersPending: 20,
  shareOffersPerDay: 20,
};
