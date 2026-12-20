import type { Database } from "@mosaic/core";
import {
  markSent,
  readTelemetry,
  type TelemetryChoice,
  telemetryEnabled,
} from "./telemetry-choice.ts";
import { buildReport, type HostFacts, type Report, DAY_MS } from "./telemetry-report.ts";

const MAX_REPORT_BYTES = 8 * 1024;
const FIRST_DELAY_MS = 10 * 60 * 1000;

/** The first report goes 10 minutes after the wizard ends, then one a day (spec 11.8) */
export function reportDue(
  state: TelemetryChoice,
  onboardingCompletedAt: string | null,
  now: Date,
): boolean {
  if (state.choice !== "send" || onboardingCompletedAt === null) return false;
  if (state.lastSentAt === null)
    return now.getTime() - new Date(onboardingCompletedAt).getTime() >= FIRST_DELAY_MS;
  return now.getTime() - new Date(state.lastSentAt).getTime() >= DAY_MS;
}

export type Post = (url: string, init: RequestInit) => Promise<Response>;

/** One attempt, no retry; a failure is the caller's to log at debug level */
export async function sendReport(
  prisma: Database,
  url: string,
  report: Report,
  post: Post,
  now?: Date,
): Promise<boolean> {
  const body = JSON.stringify(report);
  if (new TextEncoder().encode(body).byteLength > MAX_REPORT_BYTES) return false;
  const response = await post(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body,
  });
  if (!response.ok) return false;
  await markSent(prisma, now);
  return true;
}

/** version and install method come from the caller */
export function collectHost(
  known: Pick<HostFacts, "version" | "install" | "telegramEnabled">,
  machine: {
    platform: string;
    arch: string;
    cpus: number;
    totalMemBytes: number;
    bun: string;
    uptimeSeconds: number;
  },
): HostFacts {
  return {
    ...known,
    os: machine.platform,
    arch: machine.arch,
    bun: machine.bun,
    cpus: machine.cpus,
    ramGb: Math.round(machine.totalMemBytes / 1024 ** 3),
    uptimeHours: Math.round(machine.uptimeSeconds / 3600),
  };
}

export type PassResult = "disabled" | "not-due" | "sent" | "refused";

/** nothing is collected or sent until the owner chose "send" and the environment allows it */
export async function telemetryPass(
  prisma: Database,
  options: {
    url: string;
    environment: Record<string, string | undefined>;
    host: () => HostFacts;
    post: Post;
    completedAt: string | null;
    httpErrors?: (() => Promise<ReadonlyArray<readonly [string, number]>>) | undefined;
  },
  now: Date = new Date(),
): Promise<PassResult> {
  const state = await readTelemetry(prisma);
  if (!telemetryEnabled(state, options.environment)) return "disabled";
  if (!reportDue(state, options.completedAt, now)) return "not-due";
  const report = await buildReport(prisma, options.host(), {
    httpErrors: await options.httpErrors?.(),
  });
  return (await sendReport(prisma, options.url, report, options.post, now)) ? "sent" : "refused";
}
