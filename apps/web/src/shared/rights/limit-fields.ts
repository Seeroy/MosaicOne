import type { AccountLimits } from "@mosaic/api-client";
import {
  Briefcase,
  ChatsTeardrop,
  File,
  GlobeHemisphereWest,
  HardDrives,
  type Icon,
  Lightning,
  PaperPlaneTilt,
  Plugs,
  Queue,
  Robot,
  ShareNetwork,
  HourglassMedium,
  EnvelopeSimple,
} from "@phosphor-icons/react";

export const LIMIT_FIELDS = [
  { key: "storageMb", icon: HardDrives },
  { key: "fileMb", icon: File },
  { key: "jobs", icon: Briefcase },
  { key: "backgroundTasks", icon: Robot },
  { key: "concurrentRuns", icon: Queue },
  { key: "runsPerHour", icon: ChatsTeardrop },
  { key: "webPerDay", icon: GlobeHemisphereWest },
  { key: "requestsPerMinute", icon: Lightning },
  { key: "botPerMinute", icon: PaperPlaneTilt },
  { key: "networkPerMinute", icon: Plugs },
  { key: "sharesGiven", icon: ShareNetwork },
  { key: "shareOffersPending", icon: HourglassMedium },
  { key: "shareOffersPerDay", icon: EnvelopeSimple },
] as const satisfies ReadonlyArray<{ key: keyof AccountLimits; icon: Icon }>;

/** how often and how much at once, as opposed to what is counted against what is used */
export const PACE_KEYS: ReadonlySet<keyof AccountLimits> = new Set([
  "fileMb",
  "concurrentRuns",
  "runsPerHour",
  "webPerDay",
  "requestsPerMinute",
  "botPerMinute",
  "networkPerMinute",
  "sharesGiven",
  "shareOffersPending",
  "shareOffersPerDay",
]);
